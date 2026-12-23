package com.teachdash.vocabulary.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class VocabularyPracticeRepository {

	public record PractisedEntry(
			String text,
			String translation,
			String sourceLanguage,
			String translationLanguage) {

		@Override
		public String toString() {
			return "PractisedEntry[]";
		}
	}

	public record Progress(
			int streak,
			boolean learned) {
	}

	private final JdbcClient jdbc;

	VocabularyPracticeRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * The student's entry, locked until the commit. The practice state is deliberately not joined: after waiting for
	 * the lock PostgreSQL rechecks the locked row only, so a joined state could be the old one.
	 */
	public Optional<PractisedEntry> lockEntry(UUID id, UUID studentId) {
		return jdbc.sql("""
				select text, translation, source_language, translation_language
				from vocabulary_entries
				where id = :id and student_id = :studentId
				for update
				""")
				.param("id", id)
				.param("studentId", studentId)
				.query((rs, rowNum) -> new PractisedEntry(
						rs.getString("text"),
						rs.getString("translation"),
						rs.getString("source_language"),
						rs.getString("translation_language")))
				.optional();
	}

	/** The translations of all the student's entries of one language pair. */
	public List<String> pairTranslations(UUID studentId, String sourceLanguage, String translationLanguage) {
		return jdbc.sql("""
				select translation
				from vocabulary_entries
				where student_id = :studentId and source_language = :sourceLanguage
				    and translation_language = :translationLanguage
				""")
				.param("studentId", studentId)
				.param("sourceLanguage", sourceLanguage)
				.param("translationLanguage", translationLanguage)
				.query(String.class)
				.list();
	}

	/** Counts one answer; the new state is computed from the stored one in this statement. */
	public Progress recordAnswer(UUID entryId, boolean correct, Instant now) {
		return jdbc.sql("""
				insert into vocabulary_practice as p (entry_id, streak, learned, last_answer_correct,
				    last_practised_at)
				values (:id, case when :correct then 1 else 0 end, false, :correct, :now)
				on conflict (entry_id) do update set
				    streak = case when :correct then least(p.streak + 1, 3) else 0 end,
				    learned = :correct and p.streak >= 2,
				    last_answer_correct = :correct,
				    last_practised_at = :now
				returning streak, learned
				""")
				.param("id", entryId)
				.param("correct", correct)
				.param("now", Timestamp.from(now))
				.query((rs, rowNum) -> new Progress(rs.getInt("streak"), rs.getBoolean("learned")))
				.single();
	}
}
