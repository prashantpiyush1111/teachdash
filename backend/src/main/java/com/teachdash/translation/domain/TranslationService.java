package com.teachdash.translation.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.llm.LlmFeatures;
import com.teachdash.llm.LlmProperties;
import com.teachdash.llm.LlmRequest;
import com.teachdash.llm.MeteredLlmClient;
import com.teachdash.studentcontent.domain.StudentLessonService;
import com.teachdash.studentcontent.domain.StudentLessonService.ReadableItem;
import com.teachdash.translation.persistence.TranslationCacheRepository;
import com.teachdash.translation.persistence.TranslationUsageRepository;

import tools.jackson.databind.ObjectMapper;

/**
 * Translates words of an item the caller may read. Not transactional: a call to the model can take a minute and must
 * not hold a database connection.
 */
@Service
public class TranslationService {

	private static final Logger log = LoggerFactory.getLogger(TranslationService.class);

	private static final String FEATURE = LlmFeatures.TRANSLATION;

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
	private final TranslationUsageRepository usage;
	private final MeteredLlmClient llm;
	private final LlmProperties llmProperties;
	private final TranslationProperties properties;
	private final ObjectMapper mapper;
	private final Clock clock;

	/** The places for provider calls that run at once, so that a hanging provider cannot take every request thread. */
	private final Semaphore providerCalls;

	TranslationService(
			StudentLessonService lessons,
			UserRepository users,
			TranslationCacheRepository cache,
			TranslationUsageRepository usage,
			MeteredLlmClient llm,
			LlmProperties llmProperties,
			TranslationProperties properties,
			ObjectMapper mapper,
			Clock clock) {
		this.lessons = lessons;
		this.users = users;
		this.cache = cache;
		this.usage = usage;
		this.llm = llm;
		this.llmProperties = llmProperties;
		this.properties = properties;
		this.mapper = mapper;
		this.clock = clock;
		this.providerCalls = new Semaphore(properties.maxConcurrentCalls());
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

		return cachedOrAsked(userId, readable.item().id(), source, target, text);
	}

	/** Writes one line for every request that gets here, with sizes and the outcome and no text. */
	private Translation cachedOrAsked(UUID userId, UUID itemId, String source, String target,
			TranslationRequestText text) {
		String outcome = "INTERNAL_ERROR";
		boolean hit = false;
		try {
			byte[] key = TranslationCacheKey.of(
					source, target, llmProperties.modelFor(FEATURE), text.selection(), text.context());
			Optional<String> cached = cache.find(key, clock.instant().minus(properties.cacheTtl()));
			hit = cached.isPresent();
			String translation;
			if (hit) {
				translation = cached.get();
			}
			else {
				translation = askWithinBound(userId, source, target, text);
				store(key, translation);
			}
			outcome = "OK";
			return new Translation(translation, source, target);
		}
		catch (ApiException e) {
			outcome = e.code();
			throw e;
		}
		finally {
			log.info("Translation: user {} item {} selectionWords {} contextWords {} outcome {} cached {}",
					userId, itemId, text.selectionWords().size(), text.contextWords().size(), outcome, hit);
		}
	}

	/** Refuses at once, without waiting, when as many calls as allowed are already running. */
	private String askWithinBound(UUID userId, String source, String target, TranslationRequestText text) {
		if (!providerCalls.tryAcquire()) {
			throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "LLM_UNAVAILABLE");
		}
		try {
			return askWithinLimit(userId, source, target, text);
		}
		finally {
			providerCalls.release();
		}
	}

	/** Reserves a call of today before asking, and gives it back to that day when there is no translation. */
	private String askWithinLimit(UUID userId, String source, String target, TranslationRequestText text) {
		Instant now = clock.instant();
		LocalDate day = LocalDate.ofInstant(now, ZoneOffset.UTC);
		if (!usage.reserve(userId, day, properties.dailyLimit())) {
			Instant midnight = day.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
			throw ApiException.translationLimitReached(secondsRoundedUp(Duration.between(now, midnight)));
		}
		boolean answered = false;
		try {
			String translation = ask(userId, source, target, text);
			answered = true;
			return translation;
		}
		finally {
			if (!answered) {
				release(userId, day);
			}
		}
	}

	/** Never fails, so that the error of the call is the one thrown. */
	private void release(UUID userId, LocalDate day) {
		try {
			usage.release(userId, day);
		}
		catch (RuntimeException e) {
			log.warn("Translation call not released for user {} on {}: {}",
					userId, day, e.getClass().getSimpleName());
		}
	}

	private static long secondsRoundedUp(Duration duration) {
		return duration.toSeconds() + (duration.getNano() > 0 ? 1 : 0);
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
