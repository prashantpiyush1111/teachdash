package com.teachdash.translation.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.scheduling.support.SimpleTriggerContext;

import com.teachdash.translation.support.RestartedApplication;
import com.teachdash.translation.support.TranslationApiTest;

/** translation R2-S7: the nightly job that deletes expired cache entries. */
class TranslationCleanupTest extends TranslationApiTest {

	private static final String ENABLED = "teachdash.translation.cleanup.enabled";

	private static final String CRON = "teachdash.translation.cleanup.cron";

	private static final long LOCK_KEY = 7_203_411_562_004L;

	@Autowired
	private TranslationCleanupService service;

	@Autowired
	private DataSource dataSource;

	@Autowired
	private RestartedApplication restarted;

	@AfterEach
	void restoreClock() {
		testClock().reset();
	}

	/** A cron task: its expression and the next time it fires after midnight UTC (read in a non-UTC clock zone). */
	private record Registered(
			String expression,
			Instant next) {
	}

	/** The cleanup tasks of an application started with the properties; each one is also run there, if asked. */
	private List<Registered> cleanupTasks(Map<String, String> properties, boolean run) {
		try (ConfigurableApplicationContext app = restarted.start(properties)) {
			Clock midnightUtcInTokyo = Clock.fixed(Instant.parse("2030-01-01T00:00:00Z"), ZoneId.of("Asia/Tokyo"));
			List<CronTask> tasks = app.getBeansOfType(ScheduledTaskHolder.class).values().stream()
					.flatMap(holder -> holder.getScheduledTasks().stream())
					.map(ScheduledTask::getTask)
					.filter(task -> task instanceof CronTask)
					.map(task -> (CronTask) task)
					.filter(task -> task.getRunnable().toString().endsWith("TranslationCleanupJob.run"))
					.toList();
			if (run) {
				tasks.forEach(task -> task.getRunnable().run());
			}
			return tasks.stream()
					.map(task -> new Registered(
							task.getExpression(),
							task.getTrigger().nextExecution(new SimpleTriggerContext(midnightUtcInTokyo))))
					.toList();
		}
	}

	/** What a run threw, or null, so that a missing behaviour fails at an assertion. */
	private Throwable runCleanup() {
		try {
			service.run();
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	private static void execute(Connection connection, String sql) throws SQLException {
		try (Statement statement = connection.createStatement()) {
			statement.execute(sql);
		}
	}

	private int advisoryLocks() {
		return jdbc.sql("""
				select count(*)::int from pg_locks
				where locktype = 'advisory' and classid::bigint = :high and objid::bigint = :low
				""")
				.param("high", LOCK_KEY >>> 32)
				.param("low", LOCK_KEY & 0xffffffffL)
				.query(Integer.class)
				.single();
	}

	@Test
	@DisplayName("[translation/R2-S7] A nightly job deletes expired entries")
	void aNightlyJobDeletesExpiredEntries() throws SQLException {
		// given
		setClock(Instant.parse("2030-03-15T04:30:00Z"));
		Instant now = clock.instant();
		insertCached(expectedKey("en", "ru", "", "old", "old"), "old", now.minus(Duration.ofDays(30)));
		insertCached(expectedKey("en", "ru", "", "young", "young"), "young", now.minus(Duration.ofDays(29)));
		UUID user = createTeacher("cleanup@example.com", "teacher-pass-1");
		LocalDate longAgo = LocalDate.ofInstant(now.minus(Duration.ofDays(200)), ZoneOffset.UTC);
		setCalls(user, longAgo, 5);
		// expired by the real clock, which the started application reads; the rows above are in its future
		insertCached(expectedKey("en", "ru", "", "overdue", "overdue"), "overdue",
				Instant.now().minus(Duration.ofDays(31)));

		// when
		List<Registered> defaults = cleanupTasks(Map.of(ENABLED, ""), true);
		List<String> afterScheduledRun = cacheRows().stream().map(CacheRow::translation).toList();
		List<Registered> custom = cleanupTasks(Map.of(ENABLED, "true", CRON, "0 15 6 * * *"), false);
		List<Registered> disabled = cleanupTasks(Map.of(ENABLED, "false"), false);
		List<Throwable> failures = new ArrayList<>();
		List<String> underLock;
		int locksUnderLock;
		try (Connection other = dataSource.getConnection()) {
			execute(other, "select pg_advisory_lock(" + LOCK_KEY + ")");
			failures.add(runCleanup());
			underLock = cacheRows().stream().map(CacheRow::translation).toList();
			locksUnderLock = advisoryLocks();
			execute(other, "select pg_advisory_unlock(" + LOCK_KEY + ")");
		}
		failures.add(runCleanup());
		List<String> afterRelease = cacheRows().stream().map(CacheRow::translation).toList();
		int locksAfterRelease = advisoryLocks();
		int usageKept = calls(user, longAgo);
		jdbc.sql("delete from users where id = :id").param("id", user).update();
		long usageAfterDelete = countRows("translation_usage");

		// then
		assertEquals(List.of(new Registered("0 30 4 * * *", Instant.parse("2030-01-01T04:30:00Z"))), defaults);
		assertEquals(List.of(new Registered("0 15 6 * * *", Instant.parse("2030-01-01T06:15:00Z"))), custom);
		assertEquals(List.of(), disabled);
		assertEquals(List.of("old", "young"), afterScheduledRun);
		assertEquals(java.util.Arrays.asList(null, null), failures);
		assertEquals(List.of("old", "young"), underLock);
		assertEquals(1, locksUnderLock);
		assertEquals(List.of("young"), afterRelease);
		assertEquals(0, locksAfterRelease);
		assertEquals(5, usageKept);
		assertEquals(0, usageAfterDelete);
	}
}
