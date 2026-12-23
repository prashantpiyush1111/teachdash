package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;

import com.teachdash.imports.support.DuplicateTheoryExtractorConfig;
import com.teachdash.imports.support.ImportExtractApiTest;
import com.teachdash.imports.support.TestNoteExtractorConfig;
import com.teachdash.imports.support.UnknownTypeExtractorConfig;
import com.teachdash.translation.support.RestartedApplication;

import io.restassured.response.Response;

/** content-import R7-S11 and R8-S8: the application is started again with other extractors and settings. */
@Import(RestartedApplication.class)
class ImportExtractStartTest extends ImportExtractApiTest {

	@Autowired
	private RestartedApplication restarted;

	/** "starts", "fails naming x" when the root cause names x, or the root cause of another failure. */
	private String start(Map<String, String> properties, String named) {
		try (ConfigurableApplicationContext app = restarted.start(properties)) {
			return "starts";
		}
		catch (Exception e) {
			Throwable root = e;
			while (root.getCause() != null) {
				root = root.getCause();
			}
			String message = String.valueOf(root.getMessage());
			return message.contains(named) ? "fails naming " + named : "fails: " + message;
		}
	}

	private static Map<String, String> with(Class<?> extra) {
		return Map.of("spring.main.sources", extra.getName());
	}

	@Test
	@DisplayName("[content-import/R7-S11] Extractors are discovered at start, and a duplicate or unknown one stops it")
	void extractorsAreDiscoveredAtStart() {
		// given the configuration, test extractors and a teacher
		Scene a = scene("a@example.com");

		// when
		Response listed;
		List<String> registered;
		try (ConfigurableApplicationContext app = restarted.start(with(TestNoteExtractorConfig.class))) {
			int appPort = app.getEnvironment().getRequiredProperty("local.server.port", Integer.class);
			registered = extractorCodes(app);
			listed = newClientOn(appPort).withCookie("SESSION", a.client().cookie("SESSION")).get(EXTRACTORS);
		}
		String duplicate = start(with(DuplicateTheoryExtractorConfig.class), "theory");
		String unknown = start(with(UnknownTypeExtractorConfig.class), "no-such-type");

		// then
		assertAll(
				() -> {
					assertEquals("200", outcome(listed), "registered: " + registered + " " + listed.asString());
					List<String> types = listed.jsonPath().getList("types", String.class);
					assertEquals(types.stream().sorted().toList(), types);
					assertTrue(types.contains("test-note"), types.toString());
					assertTrue(types.contains("theory"), types.toString());
					assertEquals(registered, types);
				},
				() -> assertEquals("fails naming theory", duplicate),
				() -> assertEquals("fails naming no-such-type", unknown));
	}

	@Test
	@DisplayName("[content-import/R8-S8] A bad setting stops the start")
	void aBadSettingStopsTheStart() {
		// given the application's configuration
		String concurrent = "teachdash.import.extract-max-concurrent";
		String tokens = "teachdash.import.extract-max-output-tokens";
		String ru = "teachdash.import.languages.ru.name";
		String xx = "teachdash.import.languages.xx.name";
		Map<String, String> xxTranslation = Map.of("teachdash.translation.languages.xx.name", "Exian");
		Map<String, String> actual = new LinkedHashMap<>();

		// when
		actual.put("unchanged", start(Map.of(), ""));
		actual.put("concurrent 0", start(Map.of(concurrent, "0"), concurrent));
		actual.put("output tokens 0", start(Map.of(tokens, "0"), tokens));
		actual.put("ru name blank", start(Map.of(ru, " "), ru));
		try {
			jdbc.sql("insert into languages (code, content) values ('xx', true)").update();
			actual.put("content language without a name", start(xxTranslation, xx));
			Map<String, String> named = new LinkedHashMap<>(xxTranslation);
			named.put(xx, "Exian");
			actual.put("content language with a name", start(named, xx));
		}
		finally {
			jdbc.sql("delete from languages where code = 'xx'").update();
		}
		try {
			jdbc.sql("insert into languages (code, content) values ('yy', false)").update();
			actual.put("other language without a name",
					start(Map.of("teachdash.translation.languages.yy.name", "Wyan"), "yy"));
		}
		finally {
			jdbc.sql("delete from languages where code = 'yy'").update();
		}

		// then
		Map<String, String> expected = new LinkedHashMap<>();
		expected.put("unchanged", "starts");
		expected.put("concurrent 0", "fails naming " + concurrent);
		expected.put("output tokens 0", "fails naming " + tokens);
		expected.put("ru name blank", "fails naming " + ru);
		expected.put("content language without a name", "fails naming " + xx);
		expected.put("content language with a name", "starts");
		expected.put("other language without a name", "starts");
		assertEquals(expected, actual);
	}
}
