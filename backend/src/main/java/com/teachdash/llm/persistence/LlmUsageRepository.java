package com.teachdash.llm.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The llm_usage table. A sum covers created_at from {@code from} inclusive to {@code to} exclusive. */
@Repository
public class LlmUsageRepository {

	private final JdbcClient jdbc;

	LlmUsageRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public void insert(
			UUID id,
			UUID userId,
			String feature,
			String model,
			long inputTokens,
			long outputTokens,
			Instant createdAt) {
		jdbc.sql("""
				insert into llm_usage (id, user_id, feature, model, input_tokens, output_tokens, created_at)
				values (:id, :userId, :feature, :model, :inputTokens, :outputTokens, :createdAt)
				""")
				.param("id", id)
				.param("userId", userId)
				.param("feature", feature)
				.param("model", model)
				.param("inputTokens", inputTokens)
				.param("outputTokens", outputTokens)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
	}

	public long sumForUser(UUID userId, Instant from, Instant to) {
		return jdbc.sql("""
				select coalesce(sum(input_tokens + output_tokens), 0)::bigint from llm_usage
				where user_id = :userId and created_at >= :from and created_at < :to
				""")
				.param("userId", userId)
				.param("from", Timestamp.from(from))
				.param("to", Timestamp.from(to))
				.query(Long.class)
				.single();
	}

	public long sumAll(Instant from, Instant to) {
		return jdbc.sql("""
				select coalesce(sum(input_tokens + output_tokens), 0)::bigint from llm_usage
				where created_at >= :from and created_at < :to
				""")
				.param("from", Timestamp.from(from))
				.param("to", Timestamp.from(to))
				.query(Long.class)
				.single();
	}

	public int deleteCreatedBefore(Instant cutoff) {
		return jdbc.sql("delete from llm_usage where created_at < :cutoff")
				.param("cutoff", Timestamp.from(cutoff))
				.update();
	}
}
