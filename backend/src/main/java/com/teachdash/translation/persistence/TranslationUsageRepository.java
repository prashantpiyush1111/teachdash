package com.teachdash.translation.persistence;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The provider calls of a user per UTC day. Each statement commits on its own. */
@Repository
public class TranslationUsageRepository {

	private final JdbcClient jdbc;

	TranslationUsageRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Counts one call, unless the day already has as many as the limit. One statement, so parallel calls wait. */
	public boolean reserve(UUID userId, LocalDate day, int limit) {
		// the insert of a day's first call ignores the condition of the update
		if (limit <= 0) {
			return false;
		}
		return jdbc.sql("""
				insert into translation_usage (user_id, day, calls) values (:user, :day, 1)
				on conflict (user_id, day) do update set calls = translation_usage.calls + 1
				    where translation_usage.calls < :limit
				returning calls
				""")
				.param("user", userId)
				.param("day", day)
				.param("limit", limit)
				.query(Integer.class)
				.optional()
				.isPresent();
	}

	/** Takes back a reserved call of the day. */
	public void release(UUID userId, LocalDate day) {
		jdbc.sql("update translation_usage set calls = calls - 1 where user_id = :user and day = :day")
				.param("user", userId)
				.param("day", day)
				.update();
	}
}
