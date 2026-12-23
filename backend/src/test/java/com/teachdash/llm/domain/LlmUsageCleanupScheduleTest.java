package com.teachdash.llm.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.scheduling.support.SimpleTriggerContext;

import com.teachdash.TeachdashApplication;
import com.teachdash.llm.support.LlmUsageTestBase;

/** llm R4-S11: the application is started again with other properties. */
class LlmUsageCleanupScheduleTest extends LlmUsageTestBase {

	private static final String ENABLED = "teachdash.llm.usage-cleanup.enabled";

	private static final String CRON = "teachdash.llm.usage-cleanup.cron";

	@Autowired
	private Environment environment;

	/** A cron task: its expression and the next time it fires after midnight UTC (read in a non-UTC clock zone). */
	private record Registered(
			String expression,
			Instant next) {
	}

	private ConfigurableApplicationContext startApplication(Map<String, String> properties) {
		List<String> all = new ArrayList<>(List.of("server.port=0", "spring.main.banner-mode=off"));
		for (String name : List.of("spring.datasource.url", "spring.datasource.username",
				"spring.datasource.password", "teachdash.media.dir", "teachdash.import.dir", "APP_BASE_URL")) {
			all.add(name + "=" + environment.getProperty(name));
		}
		properties.forEach((name, value) -> all.add(name + "=" + value));
		return new SpringApplicationBuilder(TeachdashApplication.class)
				.web(WebApplicationType.SERVLET)
				.properties(all.toArray(String[]::new))
				.run();
	}

	private static List<CronTask> usageCleanupCronTasks(ConfigurableApplicationContext app) {
		return app.getBeansOfType(ScheduledTaskHolder.class).values().stream()
				.flatMap(holder -> holder.getScheduledTasks().stream())
				.map(ScheduledTask::getTask)
				.filter(task -> task instanceof CronTask)
				.map(task -> (CronTask) task)
				.filter(task -> task.getRunnable().toString().endsWith("LlmUsageCleanupJob.run"))
				.toList();
	}

	private List<Registered> usageCleanupTasks(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = startApplication(properties)) {
			Clock midnightUtcInTokyo = Clock.fixed(Instant.parse("2030-01-01T00:00:00Z"), ZoneId.of("Asia/Tokyo"));
			return usageCleanupCronTasks(app).stream()
					.map(task -> new Registered(
							task.getExpression(),
							task.getTrigger().nextExecution(new SimpleTriggerContext(midnightUtcInTokyo))))
					.toList();
		}
	}

	@Test
	@DisplayName("[llm/R4-S11] The cleanup runs at 04:00 UTC and can be disabled")
	void theCleanupRunsAtFourUtcAndCanBeDisabled() {
		// given the application started with enabled=true and no cron, then with a cron, then with enabled=false
		// when its scheduled tasks are read
		List<Registered> defaults = usageCleanupTasks(Map.of(ENABLED, "true"));
		List<Registered> custom = usageCleanupTasks(Map.of(ENABLED, "true", CRON, "0 30 5 * * *"));
		List<Registered> disabled = usageCleanupTasks(Map.of(ENABLED, "false"));

		// then
		assertEquals(List.of(new Registered("0 0 4 * * *", Instant.parse("2030-01-01T04:00:00Z"))), defaults);
		assertEquals(List.of(new Registered("0 30 5 * * *", Instant.parse("2030-01-01T05:30:00Z"))), custom);
		assertEquals(List.of(), disabled);

		// and the registered task deletes a row older than the retention
		UUID teacher = createTeacher("cleanup-schedule@example.com", "teacher-pass-1");
		try (ConfigurableApplicationContext app = startApplication(Map.of(ENABLED, "true"))) {
			insertUsage(teacher, 1, 1, clock.instant().minus(Duration.ofDays(91)));
			usageCleanupCronTasks(app).forEach(task -> task.getRunnable().run());
			assertEquals(List.of(), usageRows());
		}
		finally {
			jdbc.sql("delete from users where id = :id").param("id", teacher).update();
		}
	}

	@Test
	@DisplayName("[llm/R4-S11] The cleanup runs at 04:00 UTC when the enabled property is not set")
	void theCleanupRunsAtFourUtcWhenTheEnabledPropertyIsNotSet() {
		// given the application started without the enabled property and without the test profile, as in production
		// when its scheduled tasks are read
		List<Registered> tasks = usageCleanupTasks(Map.of());

		// then
		assertEquals(List.of(new Registered("0 0 4 * * *", Instant.parse("2030-01-01T04:00:00Z"))), tasks);
	}
}
