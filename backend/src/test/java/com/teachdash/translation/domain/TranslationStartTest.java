package com.teachdash.translation.domain;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

import io.restassured.response.Response;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import com.teachdash.translation.support.RestartedApplication;
import com.teachdash.translation.support.TranslationApiTest;

/** translation R2-S9 and the configurable time to live of R2-S6: the application is started with other settings. */
class TranslationStartTest extends TranslationApiTest {

	@Autowired
	private RestartedApplication restarted;

	@Autowired
	private Environment environment;

	private boolean starts(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = restarted.start(properties)) {
			return true;
		}
		catch (Exception e) {
			return false;
		}
	}

	/** Read from the JSON tree of the properties, so that a missing setting is a value and not an exception. */
	private String boundOfTheUnchangedStart() {
		try (ConfigurableApplicationContext app = restarted.start(Map.of())) {
			JsonNode bound = app.getBean(ObjectMapper.class)
					.valueToTree(app.getBean(TranslationProperties.class))
					.path("maxConcurrentCalls");
			return bound.isMissingNode() ? "missing" : bound.toString();
		}
	}

	@Test
	@DisplayName("[translation/R2-S9] A missing language name or a bad setting stops the start")
	void aMissingLanguageNameOrABadSettingStopsTheStart() {
		// given the application's configuration
		Map<String, Boolean> actual = new LinkedHashMap<>();

		// when
		actual.put("unchanged", starts(Map.of()));
		try {
			jdbc.sql("insert into languages (code, content) values ('xx', false)").update();
			actual.put("code without a name", starts(Map.of()));
		}
		finally {
			jdbc.sql("delete from languages where code = 'xx'").update();
		}
		actual.put("blank name for uk", starts(Map.of("teachdash.translation.languages.uk.name", " ")));
		actual.put("daily limit -1", starts(Map.of("teachdash.translation.daily-limit", "-1")));
		actual.put("cache ttl 0", starts(Map.of("teachdash.translation.cache-ttl", "0s")));
		actual.put("max output tokens 0", starts(Map.of("teachdash.translation.max-output-tokens", "0")));
		actual.put("concurrent calls 0", starts(Map.of("teachdash.translation.max-concurrent-calls", "0")));
		actual.put("name for an unknown code", starts(Map.of("teachdash.translation.languages.zz.name", "Zed")));
		String unchangedBound = boundOfTheUnchangedStart();

		// then
		Map<String, Boolean> expected = new LinkedHashMap<>();
		expected.put("unchanged", true);
		expected.put("code without a name", false);
		expected.put("blank name for uk", false);
		expected.put("daily limit -1", false);
		expected.put("cache ttl 0", false);
		expected.put("max output tokens 0", false);
		expected.put("concurrent calls 0", false);
		expected.put("name for an unknown code", true);
		assertAll(
				() -> assertEquals(expected, actual),
				() -> assertEquals("20", unchangedBound, "bound of concurrent calls of the unchanged start"));
	}

	@Test
	@DisplayName("[translation/R2-S6] The time to live of a cached translation is configurable")
	void theTimeToLiveOfACachedTranslationIsConfigurable() {
		// given an application with a time to live of one hour, and entries 30 minutes and 2 hours old
		UUID teacherId = teacher("teacher@example.com", "ru");
		UUID course = createCourse(teacherId, "English", "en", "en");
		Item item = item(teacherId, course, "theory", null, theory("young old"));
		open(item, student(teacherId, "Anna", "anna@example.com", "ru"));
		String model = environment.getProperty("teachdash.llm.model", "");
		insertCached(expectedKey("en", "ru", model, "young", "young old"), "молодой",
				clock.instant().minus(Duration.ofMinutes(30)));
		insertCached(expectedKey("en", "ru", model, "old", "young old"), "старый",
				clock.instant().minus(Duration.ofHours(2)));

		// when
		Response young;
		Response old;
		try (ConfigurableApplicationContext app = restarted.start(
				Map.of("teachdash.translation.cache-ttl", "1h", "teachdash.llm.model", model))) {
			int appPort = app.getEnvironment().getRequiredProperty("local.server.port", Integer.class);
			var anna = newClientOn(appPort)
					.withCookie("SESSION", loggedInAs("anna@example.com").cookie("SESSION"));
			young = translate(anna, item.studentPath(), "young", "young old");
			old = translate(anna, item.studentPath(), "old", "young old");
		}

		// then the young entry is a hit and the old one a miss, which finds no provider
		young.then().statusCode(200);
		assertEquals("молодой", young.jsonPath().getString("translation"));
		old.then().statusCode(503);
		assertEquals("LLM_UNAVAILABLE", old.jsonPath().getString("code"));
	}
}
