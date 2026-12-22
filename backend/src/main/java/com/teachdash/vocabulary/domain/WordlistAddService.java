package com.teachdash.vocabulary.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.wordlist.WordlistPayload;
import com.teachdash.items.domain.wordlist.WordlistWord;
import com.teachdash.vocabulary.persistence.VocabularyRepository;
import com.teachdash.vocabulary.persistence.VocabularyRepository.CourseSource;
import com.teachdash.vocabulary.persistence.WordlistRepository;
import com.teachdash.vocabulary.persistence.WordlistRepository.Keyed;
import com.teachdash.vocabulary.persistence.WordlistRepository.StoredItem;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Adds the words of a wordlist item to the student's dictionary in one transaction (item-wordlist R3). */
@Service
public class WordlistAddService {

	private static final Logger log = LoggerFactory.getLogger(WordlistAddService.class);

	private static final String ITEM_TYPE = "wordlist";
	private static final int MAX_WORDS = 50;

	public record Result(
			List<VocabularyEntry> added,
			List<String> skipped) {

		@Override
		public String toString() {
			return "Result[added=" + added.size() + ", skipped=" + skipped.size() + "]";
		}
	}

	private final VocabularyRepository entries;
	private final WordlistRepository wordlists;
	private final UserRepository users;
	private final AnswerRepository access;
	private final ObjectMapper mapper;
	private final Clock clock;
	private final int maxPerStudent;

	WordlistAddService(
			VocabularyRepository entries,
			WordlistRepository wordlists,
			UserRepository users,
			AnswerRepository access,
			ObjectMapper mapper,
			Clock clock,
			@Value("${teachdash.vocabulary.max-per-student}") int maxPerStudent) {
		this.entries = entries;
		this.wordlists = wordlists;
		this.users = users;
		this.access = access;
		this.mapper = mapper;
		this.clock = clock;
		this.maxPerStudent = maxPerStudent;
	}

	@Transactional
	public Result add(UUID studentId, UUID courseId, UUID lessonId, UUID itemId, String body) {
		CourseSource course = entries.findAssignedCourse(studentId, courseId).orElseThrow(ApiException::notFound);
		if (!entries.lockTeacherShared(course.teacherId())) {
			throw ApiException.notFound();
		}
		User student = users.findActiveByIdForUpdate(studentId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!access.lockAssignment(studentId, courseId) || !access.lockOpenLesson(studentId, courseId, lessonId)
				|| !entries.itemInLesson(itemId, lessonId)) {
			throw ApiException.notFound();
		}
		StoredItem item = wordlists.findItem(lessonId, itemId)
				.filter(stored -> ITEM_TYPE.equals(stored.type()))
				.orElseThrow(ApiException::notFound);
		WordlistPayload payload = payload(item);
		List<WordlistWord> rows = chooseRows(parse(body), payload.words());

		String source = course.targetLanguage();
		String translation = payload.translationLanguage();
		if (source == null || source.equals(student.getNativeLanguage()) || source.equals(translation)) {
			throw new ApiException(HttpStatus.CONFLICT, "TRANSLATION_NOT_APPLICABLE");
		}

		List<Keyed> keyed = wordlists.keys(studentId, source, translation,
				rows.stream().map(WordlistWord::word).toList());
		List<WordlistWord> fresh = new ArrayList<>();
		List<String> skipped = new ArrayList<>();
		Set<String> seen = new HashSet<>();
		for (int i = 0; i < rows.size(); i++) {
			Keyed k = keyed.get(i);
			if (k.existing() || !seen.add(k.key())) {
				skipped.add(rows.get(i).word());
			}
			else {
				fresh.add(rows.get(i));
			}
		}
		if (entries.count(studentId) + fresh.size() > maxPerStudent) {
			log.info("Wordlist add refused: student={} item={} outcome=VOCABULARY_LIMIT_REACHED", studentId, itemId);
			throw new ApiException(HttpStatus.CONFLICT, "VOCABULARY_LIMIT_REACHED");
		}

		List<VocabularyEntry> added = List.of();
		if (!fresh.isEmpty()) {
			List<UUID> ids = fresh.stream().map(row -> UUID.randomUUID()).toList();
			Set<UUID> inserted = new HashSet<>(wordlists.insertAll(studentId, course.teacherId(), courseId, lessonId,
					itemId, ids, fresh.stream().map(WordlistWord::word).toList(),
					fresh.stream().map(WordlistWord::translation).toList(), source, translation, now()));
			List<UUID> keptIds = new ArrayList<>();
			for (int i = 0; i < ids.size(); i++) {
				if (inserted.contains(ids.get(i))) {
					keptIds.add(ids.get(i));
				}
				else {
					skipped.add(fresh.get(i).word());
				}
			}
			added = keptIds.isEmpty() ? List.of() : wordlists.readBack(studentId, keptIds);
		}
		log.info("Wordlist add: student={} item={} added={} skipped={} outcome=OK", studentId, itemId, added.size(),
				skipped.size());
		return new Result(added, skipped);
	}

	private WordlistPayload payload(StoredItem item) {
		try {
			WordlistPayload payload = mapper.readValue(item.payload(), WordlistPayload.class);
			if (payload == null || payload.translationLanguage() == null || payload.words() == null
					|| payload.words().stream().anyMatch(row -> row == null || row.word() == null
							|| row.translation() == null)) {
				throw new IllegalStateException("Corrupt wordlist payload");
			}
			return payload;
		}
		catch (JacksonException e) {
			throw new IllegalStateException("Corrupt wordlist payload");
		}
	}

	private JsonNode parse(String body) {
		JsonNode node;
		try {
			node = body.isBlank() ? null
					: mapper.readerFor(JsonNode.class).with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
							.readTree(body);
		}
		catch (JacksonException e) {
			throw ApiException.malformed();
		}
		if (node == null || !node.isObject()) {
			throw ApiException.malformed();
		}
		return node;
	}

	/** The rows to add, in item order for {@code all} and in request order for {@code words}. */
	private static List<WordlistWord> chooseRows(JsonNode body, List<WordlistWord> stored) {
		JsonNode words = nullToAbsent(body.get("words"));
		JsonNode all = nullToAbsent(body.get("all"));
		if (words == null && all == null) {
			throw ApiException.required("words");
		}
		if (all != null && (words != null || !all.isBoolean() || !all.booleanValue())) {
			throw invalid(FieldErrorCodes.INVALID_FORMAT, "all");
		}
		if (all != null) {
			return stored;
		}
		if (!words.isArray()) {
			throw invalid(FieldErrorCodes.INVALID_FORMAT, "words");
		}
		if (words.isEmpty()) {
			throw ApiException.required("words");
		}
		if (words.size() > MAX_WORDS) {
			throw invalid(FieldErrorCodes.TOO_LONG, "words");
		}
		List<WordlistWord> chosen = new ArrayList<>();
		List<FieldErrorDetail> errors = new ArrayList<>();
		for (int i = 0; i < words.size(); i++) {
			JsonNode element = words.get(i);
			WordlistWord row = element.isString() ? firstRow(stored, element.asString()) : null;
			if (row == null) {
				errors.add(new FieldErrorDetail("words[" + i + "]", FieldErrorCodes.INVALID_FORMAT));
			}
			else {
				chosen.add(row);
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		return chosen;
	}

	private static ApiException invalid(String code, String field) {
		return ApiException.fields(List.of(new FieldErrorDetail(field, code)));
	}

	private static JsonNode nullToAbsent(JsonNode node) {
		return node == null || node.isNull() ? null : node;
	}

	private static WordlistWord firstRow(List<WordlistWord> stored, String word) {
		return stored.stream().filter(row -> row.word().equals(word)).findFirst().orElse(null);
	}

	private Instant now() {
		return clock.instant().truncatedTo(ChronoUnit.MILLIS);
	}
}
