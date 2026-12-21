package com.teachdash.llm;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import static com.teachdash.llm.support.LlmTestData.request;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

import com.teachdash.llm.support.LlmTestData.Attempt;
import com.teachdash.support.ApiTest;

import io.restassured.response.Response;

/** llm R3-S3, first context: the test profile has no LLM_* values and FakeLlmClient is not imported. */
class LlmNotConfiguredHealthTest extends ApiTest {

	@Autowired
	private LlmClient llmClient;

	@Test
	@DisplayName("[llm/R3-S3] The application starts and health is unchanged when not configured")
	void startsAndHealthIsUnchangedWhenNotConfigured() {
		// given the application is running with no LLM_* values

		// when
		Response health = given().port(port).get("/actuator/health");
		Attempt attempt = Attempt.of(llmClient, request());

		// then: the whole body, so any added component or detail fails here
		health.then().statusCode(200).body("$",
				equalTo(Map.of("status", "UP", "groups", List.of("liveness", "readiness"))));
		attempt.expectError(HttpStatus.SERVICE_UNAVAILABLE, "LLM_UNAVAILABLE");
	}
}
