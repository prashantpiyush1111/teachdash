package com.teachdash.translation.support;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

import com.teachdash.TeachdashApplication;

/**
 * Starts the application again on the same database, without the test profile and with the other cleanups and the job
 * worker off. Properties are passed as command line arguments, so that they win over application.properties.
 */
@TestComponent
public class RestartedApplication {

	@Autowired
	private Environment environment;

	/** A property with an empty value is left unset when it names the translation cleanup switch. */
	public ConfigurableApplicationContext start(Map<String, String> properties) {
		Map<String, String> all = new LinkedHashMap<>();
		all.put("server.port", "0");
		all.put("server.address", "127.0.0.1");
		all.put("spring.main.banner-mode", "off");
		for (String name : List.of("spring.datasource.url", "spring.datasource.username",
				"spring.datasource.password", "teachdash.media.dir", "teachdash.import.dir", "APP_BASE_URL")) {
			all.put(name, environment.getProperty(name));
		}
		all.put("spring.datasource.hikari.maximum-pool-size", "4");
		all.put("teachdash.import.cleanup.enabled", "false");
		all.put("teachdash.media.cleanup.enabled", "false");
		all.put("teachdash.llm.usage-cleanup.enabled", "false");
		all.put("teachdash.jobs.worker.enabled", "false");
		// never a real provider, whatever the machine's environment holds
		all.put("teachdash.llm.base-url", "");
		all.put("teachdash.llm.api-key", "");
		all.put("teachdash.llm.model-translation", "");
		all.put("teachdash.llm.model-import", "");
		all.put("teachdash.translation.cleanup.enabled", "false");
		all.putAll(properties);
		List<String> arguments = new ArrayList<>();
		all.forEach((name, value) -> {
			if (!(name.equals("teachdash.translation.cleanup.enabled") && value.isEmpty())) {
				arguments.add("--" + name + "=" + value);
			}
		});
		return new SpringApplicationBuilder(TeachdashApplication.class)
				.web(WebApplicationType.SERVLET)
				.run(arguments.toArray(String[]::new));
	}
}
