package com.teachdash.vocabulary.domain;

import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.common.ApiException;
import com.teachdash.items.domain.normalise.AnswerNormaliser;
import com.teachdash.items.domain.normalise.CourseNormalisation;
import com.teachdash.vocabulary.persistence.VocabularyPracticeRepository;
import com.teachdash.vocabulary.persistence.VocabularyPracticeRepository.PractisedEntry;
import com.teachdash.vocabulary.persistence.VocabularyPracticeRepository.Progress;

@Service
public class VocabularyPracticeService {

	public record CheckedAnswer(
			boolean correct,
			String expected,
			int streak,
			boolean learned) {

		@Override
		public String toString() {
			return "CheckedAnswer[correct=" + correct + ", streak=" + streak + ", learned=" + learned + "]";
		}
	}

	private static final int CHOICES = 4;

	private final VocabularyPracticeRepository practice;
	private final AnswerNormaliser normaliser;
	private final Clock clock;

	VocabularyPracticeService(VocabularyPracticeRepository practice, AnswerNormaliser normaliser, Clock clock) {
		this.practice = practice;
		this.normaliser = normaliser;
		this.clock = clock;
	}

	/**
	 * Checks one trainer answer to the student's entry and counts it: with {@code choose} against the translation,
	 * else against the text.
	 */
	@Transactional
	public CheckedAnswer answer(UUID studentId, UUID entryId, boolean choose, String answer) {
		PractisedEntry entry = practice.lockEntry(entryId, studentId).orElseThrow(ApiException::notFound);
		CourseNormalisation normalisation = normaliser.forLanguages(entry.translationLanguage(),
				entry.sourceLanguage());
		if (choose && differentTranslations(studentId, entry, normalisation) < CHOICES) {
			throw ApiException.conflict("NOT_ENOUGH_ENTRIES");
		}
		String expected = choose ? entry.translation() : entry.text();
		boolean correct = normalisation.normalise(answer).equals(normalisation.normalise(expected));
		Progress progress = practice.recordAnswer(entryId, correct,
				clock.instant().truncatedTo(ChronoUnit.MILLIS));
		return new CheckedAnswer(correct, expected, progress.streak(), progress.learned());
	}

	private long differentTranslations(UUID studentId, PractisedEntry entry, CourseNormalisation normalisation) {
		return practice.pairTranslations(studentId, entry.sourceLanguage(), entry.translationLanguage()).stream()
				.map(normalisation::normalise)
				.distinct()
				.count();
	}
}
