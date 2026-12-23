package com.teachdash.translation.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TranslationCacheRepository {

	private final JdbcClient jdbc;

	TranslationCacheRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** The translation of the key, unless it was written at the cutoff or before it. */
	public Optional<String> find(byte[] keyHash, Instant cutoff) {
		return jdbc.sql("""
				select translation from translation_cache where key_hash = :key and created_at > :cutoff
				""")
				.param("key", keyHash)
				.param("cutoff", Timestamp.from(cutoff))
				.query(String.class)
				.optional();
	}

	/** Deletes the rows written at the cutoff or before it, those that {@link #find} no longer reads. */
	public int deleteCreatedAtOrBefore(Instant cutoff) {
		return jdbc.sql("delete from translation_cache where created_at <= :cutoff")
				.param("cutoff", Timestamp.from(cutoff))
				.update();
	}

	/** Also replaces an expired row of the key. */
	public void save(byte[] keyHash, String translation, Instant createdAt) {
		jdbc.sql("""
				insert into translation_cache (key_hash, translation, created_at)
				values (:key, :translation, :createdAt)
				on conflict (key_hash) do update
				    set translation = excluded.translation, created_at = excluded.created_at
				""")
				.param("key", keyHash)
				.param("translation", translation)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
	}
}
