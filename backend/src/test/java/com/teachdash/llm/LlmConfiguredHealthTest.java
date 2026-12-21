package com.teachdash.llm;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import static com.teachdash.llm.support.LlmTestData.request;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.teachdash.llm.support.LlmTestData.Attempt;
import com.teachdash.llm.support.StubLlmServer;
import com.teachdash.llm.support.StubLlmServer.Reply;
import com.teachdash.support.ApiTest;

import io.restassured.response.Response;

/** llm R3-S3, second context: all three LLM_* values point at a stub; the answer and health match the first. */
class LlmConfiguredHealthTest extends ApiTest {

	private static final StubLlmServer STUB = new StubLlmServer();

	static {
		STUB.reply(Reply.completion("Hello", 12, 3));
		Runtime.getRuntime().addShutdownHook(new Thread(STUB::close));
	}

	@DynamicPropertySource
	static void llm(DynamicPropertyRegistry registry) {
		registry.add("teachdash.llm.base-url", () -> STUB.baseUrl() + "/v1");
		registry.add("teachdash.llm.model", () -> "test-model");
		registry.add("teachdash.llm.api-key", () -> "test-key");
	}

	@Autowired
	private LlmClient llmClient;

	@Test
	@DisplayName("[llm/R3-S3] The application starts and health is unchanged when configured")
	void startsAndHealthIsUnchangedWhenConfigured() {
		// given the application is running with the three LLM_* values set

		// when
		Response health = given().port(port).get("/actuator/health");
		Attempt attempt = Attempt.of(llmClient, request());

		// then: the whole body, so any added component or detail fails here
		health.then().statusCode(200).body("$",
				equalTo(Map.of("status", "UP", "groups", List.of("liveness", "readiness"))));
		assertEquals("Hello", attempt.expectResponse().answer());
	}
}
