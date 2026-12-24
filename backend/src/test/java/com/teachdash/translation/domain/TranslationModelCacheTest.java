package com.teachdash.translation.domain;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;

import io.restassured.response.Response;

import com.teachdash.llm.support.StubLlmServer;
import com.teachdash.llm.support.StubLlmServer.Reply;
import com.teachdash.translation.support.RestartedApplication;
import com.teachdash.translation.support.TranslationApiTest;

/** llm R7-S4: the translation cache across a change of the models, the application started with other settings. */
class TranslationModelCacheTest extends TranslationApiTest {

	@Autowired
	private RestartedApplication restarted;

	/** The status and translation of one request, and the models of all provider requests so far. */
	private record Answer(
			int status,
			String translation,
			List<String> providerModels) {
	}

	@Test
	@DisplayName("[llm/R7-S4] Only a change of the resolved translation model misses the translation cache")
	void onlyANewTranslationModelMissesTheCache() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given a translation cached under the model text-model
			stub.reply(Reply.completion("новый перевод", 10, 2));
			UUID teacherId = teacher("teacher@example.com", "ru");
			UUID course = createCourse(teacherId, "English", "en", "en");
			Item item = item(teacherId, course, "theory", null, theory("young old"));
			open(item, student(teacherId, "Anna", "anna@example.com", "ru"));
			insertCached(expectedKey("en", "ru", "text-model", "young", "young old"), "молодой", clock.instant());
			CacheRow old = cacheRows().get(0);
			String session = loggedInAs("anna@example.com").cookie("SESSION");
			List<Map<String, String>> featureModels = List.of(
					Map.of("teachdash.llm.model-import", "vision-model"),
					Map.of("teachdash.llm.model-translation", "text-model"),
					Map.of("teachdash.llm.model-translation", "fast-model"));

			// when
			List<Answer> answers = new ArrayList<>();
			for (Map<String, String> models : featureModels) {
				Map<String, String> properties = new LinkedHashMap<>(models);
				properties.put("teachdash.llm.base-url", stub.baseUrl() + "/v1");
				properties.put("teachdash.llm.api-key", "test-key");
				properties.put("teachdash.llm.model", "text-model");
				try (ConfigurableApplicationContext app = restarted.start(properties)) {
					int appPort = app.getEnvironment().getRequiredProperty("local.server.port", Integer.class);
					Response response = translate(newClientOn(appPort).withCookie("SESSION", session),
							item.studentPath(), "young", "young old");
					answers.add(new Answer(response.statusCode(), response.jsonPath().getString("translation"),
							stub.requests()
									.stream()
									.map(request -> request.json().path("model").asString())
									.toList()));
				}
			}

			// then
			List<CacheRow> rows = cacheRows();
			String newKey = HexFormat.of()
					.formatHex(expectedKey("en", "ru", "fast-model", "young", "young old"));
			assertAll(
					() -> assertEquals(new Answer(200, "молодой", List.of()), answers.get(0)),
					() -> assertEquals(new Answer(200, "молодой", List.of()), answers.get(1)),
					() -> assertEquals(new Answer(200, "новый перевод", List.of("fast-model")), answers.get(2)),
					() -> assertEquals(List.of(old),
							rows.stream().filter(row -> row.keyHash().equals(old.keyHash())).toList()),
					() -> assertEquals(List.of("новый перевод"),
							rows.stream()
									.filter(row -> row.keyHash().equals(newKey))
									.map(CacheRow::translation)
									.toList()));
		}
	}
}
