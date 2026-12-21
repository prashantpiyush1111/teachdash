package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.scheduling.support.SimpleTriggerContext;

import com.teachdash.imports.support.ImportCleanupTestBase;

/** content-import R3-S12 and the start cases of R3-S13: the application is started again with other properties. */
class ImportCleanupScheduleTest extends ImportCleanupTestBase {

	private static final String ENABLED = "teachdash.import.cleanup.enabled";

	private static final String CRON = "teachdash.import.cleanup.cron";

	private static final String RETENTION_PROPERTY = "teachdash.import.retention";

	private static final String GRACE_PROPERTY = "teachdash.import.cleanup.grace";

	/** A cron task: its expression and the next time it fires after midnight UTC (read in a non-UTC clock zone). */
	private record Registered(
			String expression,
			Instant next) {
	}

	/** The cron tasks of the import cleanup and of the media cleanup of an application started with the properties. */
	private record Tasks(
			List<Registered> imports,
			List<Registered> media) {
	}

	private Tasks cleanupTasks(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = startApplication(properties)) {
			Clock midnightUtcInTokyo = Clock.fixed(Instant.parse("2030-01-01T00:00:00Z"), ZoneId.of("Asia/Tokyo"));
			List<CronTask> tasks = app.getBeansOfType(ScheduledTaskHolder.class).values().stream()
					.flatMap(holder -> holder.getScheduledTasks().stream())
					.map(ScheduledTask::getTask)
					.filter(task -> task instanceof CronTask)
					.map(task -> (CronTask) task)
					.toList();
			return new Tasks(
					registered(tasks, "ImportCleanupJob.run", midnightUtcInTokyo),
					registered(tasks, "MediaCleanupJob.run", midnightUtcInTokyo));
		}
	}

	private static List<Registered> registered(List<CronTask> tasks, String runnableSuffix, Clock clock) {
		return tasks.stream()
				.filter(task -> task.getRunnable().toString().endsWith(runnableSuffix))
				.map(task -> new Registered(
						task.getExpression(),
						task.getTrigger().nextExecution(new SimpleTriggerContext(clock))))
				.toList();
	}

	/** The failure of the start, or null when the application started. */
	private Throwable startFailure(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = startApplication(properties)) {
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	private static String messages(Throwable failure) {
		StringBuilder text = new StringBuilder();
		for (Throwable current = failure; current != null; current = current.getCause()) {
			text.append(current.getMessage()).append('\n');
		}
		return text.toString();
	}

	@Test
	@DisplayName("[content-import/R3-S12] The cleanup task is registered with the configured cron, or not at all when disabled")
	void theCleanupTaskIsRegisteredWithTheConfiguredCron() {
		// given the application started with no import cleanup properties, then with enabled=false, then with the cron "0 30 4 * * *"
		// when the registered scheduled tasks are read
		Tasks defaults = cleanupTasks(Map.of());
		Tasks disabled = cleanupTasks(Map.of(ENABLED, "false"));
		Tasks custom = cleanupTasks(Map.of(CRON, "0 30 4 * * *"));

		// then with no properties one import cron task is registered with "0 30 3 * * *" in the zone UTC
		assertEquals(1, defaults.imports().size());
		assertEquals("0 30 3 * * *", defaults.imports().get(0).expression());
		assertEquals(Instant.parse("2030-01-01T03:30:00Z"), defaults.imports().get(0).next());
		// and the media cleanup task is registered apart from it
		assertEquals(1, defaults.media().size());
		// and with enabled=false no import cleanup task is registered and the media one is
		assertEquals(0, disabled.imports().size());
		assertEquals(1, disabled.media().size());
		// and with the cron set the task has "0 30 4 * * *", still in UTC
		assertEquals(1, custom.imports().size());
		assertEquals("0 30 4 * * *", custom.imports().get(0).expression());
		assertEquals(Instant.parse("2030-01-01T04:30:00Z"), custom.imports().get(0).next());
	}

	@Test
	@DisplayName("[content-import/R3-S13] A retention below 1 day or a grace below 1 hour stops the start, with the job enabled or not")
	void valuesBelowTheMinimumStopTheStart() {
		// given the retention "23h", then the grace "59m", then "1h", each with the job enabled and with enabled=false
		// when the application starts with each value
		Throwable lowRetentionEnabled = startFailure(Map.of(RETENTION_PROPERTY, "23h", ENABLED, "true"));
		Throwable lowRetentionDisabled = startFailure(Map.of(RETENTION_PROPERTY, "23h", ENABLED, "false"));
		Throwable lowGraceEnabled = startFailure(Map.of(GRACE_PROPERTY, "59m", ENABLED, "true"));
		Throwable lowGraceDisabled = startFailure(Map.of(GRACE_PROPERTY, "59m", ENABLED, "false"));
		Throwable okEnabled = startFailure(Map.of(GRACE_PROPERTY, "1h", ENABLED, "true"));
		Throwable okDisabled = startFailure(Map.of(GRACE_PROPERTY, "1h", ENABLED, "false"));

		// then with the retention "23h" the start fails with a message naming the property and the minimum of 1 day
		assertNotNull(lowRetentionEnabled, "23h with the job enabled must not start");
		assertNotNull(lowRetentionDisabled, "23h with the job disabled must not start");
		for (Throwable failure : List.of(lowRetentionEnabled, lowRetentionDisabled)) {
			String text = messages(failure);
			assertTrue(text.contains(RETENTION_PROPERTY), text);
			assertTrue(text.matches("(?is).*(\\b1 ?days?\\b|\\b1d\\b|\\bP1D\\b|one day).*"), text);
		}
		// and with the grace "59m" the start fails with a message naming the property and the minimum of 1 hour
		assertNotNull(lowGraceEnabled, "59m with the job enabled must not start");
		assertNotNull(lowGraceDisabled, "59m with the job disabled must not start");
		for (Throwable failure : List.of(lowGraceEnabled, lowGraceDisabled)) {
			String text = messages(failure);
			assertTrue(text.contains(GRACE_PROPERTY), text);
			assertTrue(text.matches("(?is).*(\\b1 ?hours?\\b|\\b1h\\b|\\bPT1H\\b|one hour).*"), text);
		}
		// and with "1h" it starts, with enabled true and false alike
		assertNull(okEnabled);
		assertNull(okDisabled);
	}
}
