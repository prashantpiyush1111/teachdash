package com.teachdash.translation.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.llm.LlmProperties;
import com.teachdash.support.TestClient;
import com.teachdash.translation.support.TranslationApiTest;

/** translation R3-S6: the daily limit set to 0. */
@TestPropertySource(properties = "teachdash.translation.daily-limit=0")
class TranslationZeroLimitTest extends TranslationApiTest {

	private static final String SENTENCE = "I like green apples.";

	@Autowired
	private LlmProperties llmProperties;

	@Test
	@DisplayName("[translation/R3-S6] A limit of 0 refuses every provider call")
	void aLimitOf0RefusesEveryProviderCall() {
		// given
		UUID teacherId = teacher("teacher@example.com", "ru");
		UUID course = createCourse(teacherId, "English", "en", "en");
		Item item = item(teacherId, course, "theory", null, theory(SENTENCE));
		UUID studentId = student(teacherId, "Anna", "anna@example.com", "ru");
		open(item, studentId);
		insertCached(expectedKey("en", "ru", llmProperties.model(), "apples", SENTENCE), "яблоки", clock.instant());
		TestClient anna = loggedInAs("anna@example.com");
		llm.willAnswer("зелёный", 1, 1);

		// when
		Response fresh = translate(anna, item.studentPath(), "green", SENTENCE);
		Response cached = translate(anna, item.studentPath(), "apples", SENTENCE);

		// then
		fresh.then().statusCode(429);
		assertEquals("TRANSLATION_LIMIT_REACHED", fresh.jsonPath().getString("code"));
		assertEquals(0, llm.requests().size());
		cached.then().statusCode(200);
		assertEquals("яблоки", cached.jsonPath().getString("translation"));
		assertEquals(0, calls(studentId, today()));
	}
}
