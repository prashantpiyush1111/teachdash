package com.teachdash.llm.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.llm.support.LlmUsageTestBase;

/** llm R4-S10 and S12: the retention, at service level on the test clock. */
class LlmUsageCleanupTest extends LlmUsageTestBase {

	private static final long LOCK_KEY = 7_203_411_562_003L;

	@Autowired
	private LlmUsageCleanupService cleanup;

	@Autowired
	private DataSource dataSource;

	private Throwable runCatching() {
		try {
			cleanup.run();
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	private Set<UUID> rowIds() {
		return usageRows().stream().map(UsageRow::id).collect(Collectors.toSet());
	}

	private long advisoryLocks() {
		return jdbc.sql("""
				select count(*) from pg_locks
				where locktype = 'advisory'
				  and database = (select oid from pg_database where datname = current_database())
				""").query(Long.class).single();
	}

	@Test
	@DisplayName("[llm/R4-S10] Rows older than 90 days are deleted and a user's rows go with the user")
	void oldRowsAreDeletedAndRowsGoWithTheUser() {
		// given
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		setClock(Instant.parse("2030-06-15T12:00:00Z"));
		Instant exactly = clock.instant().minus(Duration.ofDays(90));
		UUID atTheLimit = insertUsage(teacherA, 1, 1, exactly);
		insertUsage(teacherA, 1, 1, exactly.minusMillis(1));
		UUID recent = insertUsage(teacherA, 1, 1, clock.instant().minus(Duration.ofHours(1)));
		UUID ofB = insertUsage(teacherB, 1, 1, clock.instant());

		// when
		Throwable thrown = runCatching();
		Set<UUID> afterRun = rowIds();
		jdbc.sql("delete from users where id = :id").param("id", teacherB).update();
		Set<UUID> afterDeletion = rowIds();

		// then
		assertNull(thrown);
		assertEquals(Set.of(atTheLimit, recent, ofB), afterRun);
		assertEquals(Set.of(atTheLimit, recent), afterDeletion);
	}

	@Test
	@DisplayName("[llm/R4-S12] The cleanup is skipped while another run holds the lock")
	void theCleanupIsSkippedWhileTheLockIsHeld() throws SQLException {
		// given
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID old = insertUsage(teacherA, 1, 1, clock.instant().minus(Duration.ofDays(91)));
		Throwable first;
		List<UUID> afterFirst;
		try (Connection other = dataSource.getConnection(); Statement statement = other.createStatement()) {
			try (var result = statement.executeQuery("select pg_try_advisory_lock(" + LOCK_KEY + ")")) {
				assertTrue(result.next() && result.getBoolean(1), "the test could not take the lock");
			}

			// when the cleanup runs, then the lock is released and it runs again
			try {
				first = runCatching();
				afterFirst = usageRows().stream().map(UsageRow::id).toList();
			}
			finally {
				statement.execute("select pg_advisory_unlock(" + LOCK_KEY + ")");
			}
		}
		Throwable second = runCatching();

		// then
		assertNull(first);
		assertEquals(List.of(old), afterFirst);
		assertNull(second);
		assertEquals(List.of(), usageRows());
		assertEquals(0, advisoryLocks());
	}
}
