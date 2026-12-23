package com.teachdash.translation.domain;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.teachdash.translation.persistence.TranslationCacheRepository;

/** Deletes expired cache entries; one run at a time, held by an advisory lock. */
@Service
public class TranslationCleanupService {

	private static final Logger log = LoggerFactory.getLogger(TranslationCleanupService.class);

	private static final long ADVISORY_LOCK_KEY = 7_203_411_562_004L;

	private final DataSource dataSource;
	private final TranslationCacheRepository cache;
	private final TranslationProperties properties;
	private final Clock clock;

	TranslationCleanupService(
			DataSource dataSource,
			TranslationCacheRepository cache,
			TranslationProperties properties,
			Clock clock) {
		this.dataSource = dataSource;
		this.cache = cache;
		this.properties = properties;
		this.clock = clock;
	}

	public void run() {
		try (Connection lockConnection = dataSource.getConnection()) {
			if (!tryLock(lockConnection)) {
				log.info("Translation cache cleanup skipped, another run holds the lock");
				return;
			}
			try {
				int deleted = cache.deleteCreatedAtOrBefore(clock.instant().minus(properties.cacheTtl()));
				log.info("Translation cache cleanup finished: {} rows deleted", deleted);
			}
			finally {
				releaseLock(lockConnection);
			}
		}
		catch (SQLException e) {
			throw new IllegalStateException("Translation cache cleanup could not use the database", e);
		}
	}

	private static boolean tryLock(Connection connection) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement("select pg_try_advisory_lock(?)")) {
			statement.setLong(1, ADVISORY_LOCK_KEY);
			try (ResultSet result = statement.executeQuery()) {
				return result.next() && result.getBoolean(1);
			}
		}
	}

	/** A lock that cannot be released ends with its session, or the pooled connection would keep it. */
	private static void releaseLock(Connection connection) {
		try {
			if (unlock(connection)) {
				return;
			}
			log.warn("Translation cache cleanup found its lock already released, closing the connection");
		}
		catch (SQLException e) {
			log.warn("Translation cache cleanup could not release its lock, closing the connection: {}",
					e.getClass().getSimpleName());
		}
		try {
			connection.abort(Runnable::run);
		}
		catch (SQLException e) {
			log.warn("Translation cache cleanup could not close the connection that holds its lock: {}",
					e.getClass().getSimpleName());
		}
	}

	private static boolean unlock(Connection connection) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement("select pg_advisory_unlock(?)")) {
			statement.setLong(1, ADVISORY_LOCK_KEY);
			try (ResultSet result = statement.executeQuery()) {
				return result.next() && result.getBoolean(1);
			}
		}
	}
}
