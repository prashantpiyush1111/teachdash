package com.teachdash.translation.domain;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.llm.LlmProperties;
import com.teachdash.llm.LlmRequest;
import com.teachdash.llm.MeteredLlmClient;
import com.teachdash.studentcontent.domain.StudentLessonService;
import com.teachdash.studentcontent.domain.StudentLessonService.ReadableItem;
import com.teachdash.translation.persistence.TranslationCacheRepository;

import tools.jackson.databind.ObjectMapper;

/**
 * Translates words of an item the caller may read. Not transactional: a call to the model can take a minute and must
 * not hold a database connection.
 */
@Service
public class TranslationService {

	private static final Logger log = LoggerFactory.getLogger(TranslationService.class);

	private static final String FEATURE = "translation";

	private static final int MAX_TRANSLATION_LENGTH = 500;

	private static final String SYSTEM_TEXT = """
			Translate the selection, as it is used in the context, from %s into %s. \
			Answer with the translation only.""";

	private static final String USER_TEXT = """
			Context:
			%s

			Selection:
			%s""";

	private final StudentLessonService lessons;
	private final UserRepository users;
	private final TranslationCacheRepository cache;
	private final MeteredLlmClient llm;
	private final LlmProperties llmProperties;
	private final TranslationProperties properties;
	private final ObjectMapper mapper;
	private final Clock clock;

	TranslationService(
			StudentLessonService lessons,
			UserRepository users,
			TranslationCacheRepository cache,
			MeteredLlmClient llm,
			LlmProperties llmProperties,
			TranslationProperties properties,
			ObjectMapper mapper,
			Clock clock) {
		this.lessons = lessons;
		this.users = users;
		this.cache = cache;
		this.llm = llm;
		this.llmProperties = llmProperties;
		this.properties = properties;
		this.mapper = mapper;
		this.clock = clock;
	}

	public Translation translateForStudent(UUID studentId, UUID courseId, UUID lessonId, UUID itemId,
			String selection, String context) {
		return translate(studentId, () -> lessons.readOpenItem(studentId, courseId, lessonId, itemId),
				selection, context);
	}

	public Translation translateForTeacher(UUID teacherId, UUID courseId, UUID lessonId, UUID partId, UUID itemId,
			String selection, String context) {
		return translate(teacherId, () -> lessons.readOwnItem(teacherId, courseId, lessonId, partId, itemId),
				selection, context);
	}

	/** The order of the checks decides what a caller learns: body, access, language pair, context. */
	private Translation translate(UUID userId, Supplier<ReadableItem> lookup, String selection, String context) {
		TranslationRequestText text = TranslationRequestText.of(selection, context);
		ReadableItem readable = lookup.get();
		String source = readable.targetLanguage();
		String target = users.findById(userId).orElseThrow().getNativeLanguage();
		if (source == null || source.equals(target)) {
			throw ApiException.conflict("TRANSLATION_NOT_APPLICABLE");
		}
		requireInItem(readable, text.contextWords());

		byte[] key = TranslationCacheKey.of(source, target, llmProperties.model(), text.selection(), text.context());
		Optional<String> cached = cache.find(key, clock.instant().minus(properties.cacheTtl()));
		if (cached.isPresent()) {
			return new Translation(cached.get(), source, target);
		}
		String translation = ask(userId, source, target, text);
		store(key, translation);
		return new Translation(translation, source, target);
	}

	private void requireInItem(ReadableItem readable, List<String> contextWords) {
		List<String> strings = TranslatableStrings.of(
				readable.item().title(), mapper.valueToTree(readable.item().content()));
		boolean found = strings.stream()
				.map(string -> TranslationWords.of(TranslationWords.clean(string)))
				.anyMatch(words -> TranslationWords.containsInOrder(words, contextWords));
		if (!found) {
			throw ApiException.fields(List.of(new FieldErrorDetail("context", FieldErrorCodes.NOT_IN_ITEM)));
		}
	}

	/** The request and the response carry the text and are never logged. */
	private String ask(UUID userId, String source, String target, TranslationRequestText text) {
		LlmRequest request = new LlmRequest(
				SYSTEM_TEXT.formatted(languageName(source), languageName(target)),
				USER_TEXT.formatted(text.context(), text.selection()),
				List.of(),
				properties.maxOutputTokens(),
				FEATURE,
				userId,
				TranslationService::fits);
		return llm.complete(request).answer().trim();
	}

	private String languageName(String code) {
		return properties.languages().get(code).name();
	}

	private static boolean fits(String answer) {
		int length = answer.trim().length();
		return length >= 1 && length <= MAX_TRANSLATION_LENGTH;
	}

	/** The cache is only an optimisation. Only the class of a failure is logged: its message can quote the row. */
	private void store(byte[] key, String translation) {
		try {
			cache.save(key, translation, clock.instant());
		}
		catch (RuntimeException e) {
			log.warn("Translation not cached: {}", e.getClass().getSimpleName());
		}
	}
}
