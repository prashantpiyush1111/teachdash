package com.teachdash.llm;

import static com.teachdash.llm.support.LlmTestData.FEATURE;
import static com.teachdash.llm.support.LlmTestData.count;
import static com.teachdash.llm.support.LlmTestData.properties;
import static com.teachdash.llm.support.LlmTestData.request;
import static com.teachdash.llm.support.LlmTestData.requestWithImages;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.llm.support.LlmTestData.Attempt;
import com.teachdash.llm.support.StubLlmServer;
import com.teachdash.llm.support.StubLlmServer.Recorded;
import com.teachdash.llm.support.StubLlmServer.Reply;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import tools.jackson.databind.JsonNode;

/** llm R1: the request that reaches the provider, the answer and the counts. */
class HttpLlmClientRequestTest {

	private static HttpLlmClient client(StubLlmServer stub, String path) {
		return new HttpLlmClient(properties(stub.baseUrl() + path), new SimpleMeterRegistry());
	}

	@Test
	@DisplayName("[llm/R1-S1] Text and two images arrive in the chat completions body")
	void textAndTwoImagesArrive() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient client = client(stub, "/v1");
			byte[] png = { (byte) 0x89, 'P', 'N', 'G', 1, 2, 3 };
			byte[] jpeg = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 9, 8, 7 };

			// when
			Attempt attempt = Attempt.of(client, requestWithImages(png, jpeg));

			// then
			attempt.expectResponse();
			assertEquals(1, stub.requests().size());
			Recorded recorded = stub.requests().get(0);
			assertEquals("POST", recorded.method());
			assertEquals("/v1/chat/completions", recorded.path());
			JsonNode body = recorded.json();
			assertEquals("test-model", body.path("model").asString());
			assertEquals(300, body.path("max_tokens").asInt());
			JsonNode messages = body.path("messages");
			assertEquals("system", messages.get(0).path("role").asString());
			assertEquals("You grade homework.", messages.get(0).path("content").asString());
			assertEquals("user", messages.get(1).path("role").asString());
			JsonNode parts = messages.get(1).path("content");
			assertEquals(3, parts.size());
			assertEquals("text", parts.get(0).path("type").asString());
			assertEquals("Grade this.", parts.get(0).path("text").asString());
			assertEquals("image_url", parts.get(1).path("type").asString());
			assertEquals("image_url", parts.get(2).path("type").asString());
			String first = parts.get(1).path("image_url").path("url").asString();
			String second = parts.get(2).path("image_url").path("url").asString();
			assertTrue(first.startsWith("data:image/png;base64,"));
			assertTrue(second.startsWith("data:image/jpeg;base64,"));
			assertArrayEquals(png, Base64.getDecoder().decode(first.substring("data:image/png;base64,".length())));
			assertArrayEquals(jpeg, Base64.getDecoder().decode(second.substring("data:image/jpeg;base64,".length())));
		}
	}

	@Test
	@DisplayName("[llm/R1-S2] A request without images has only the text part")
	void withoutImagesOnlyTheTextPart() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient client = client(stub, "/v1");

			// when
			Attempt attempt = Attempt.of(client, request());

			// then
			attempt.expectResponse();
			assertEquals(1, stub.requests().size());
			JsonNode parts = stub.requests().get(0).json().path("messages").get(1).path("content");
			assertEquals(1, parts.size());
			assertEquals("text", parts.get(0).path("type").asString());
			assertEquals("Grade this.", parts.get(0).path("text").asString());
		}
	}

	@Test
	@DisplayName("[llm/R1-S3] The token limit goes under the configured field name")
	void tokenLimitFieldName() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient defaultField = new HttpLlmClient(
					properties(stub.baseUrl(), "test-model", "test-key", "max_tokens"), new SimpleMeterRegistry());
			HttpLlmClient newField = new HttpLlmClient(
					properties(stub.baseUrl(), "test-model", "test-key", "max_completion_tokens"),
					new SimpleMeterRegistry());

			// when
			Attempt first = Attempt.of(defaultField, request());
			Attempt second = Attempt.of(newField, request());

			// then
			first.expectResponse();
			second.expectResponse();
			assertEquals(2, stub.requests().size());
			JsonNode firstBody = stub.requests().get(0).json();
			JsonNode secondBody = stub.requests().get(1).json();
			assertEquals(300, firstBody.path("max_tokens").asInt());
			assertTrue(firstBody.path("max_completion_tokens").isMissingNode());
			assertEquals(300, secondBody.path("max_completion_tokens").asInt());
			assertTrue(secondBody.path("max_tokens").isMissingNode());
		}
	}

	@Test
	@DisplayName("[llm/R1-S5] The key is sent only as a Bearer header")
	void keyOnlyAsBearer() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient client = new HttpLlmClient(
					properties(stub.baseUrl() + "/v1", "test-model", "secret-key-123", "max_tokens"),
					new SimpleMeterRegistry());

			// when
			Attempt attempt = Attempt.of(client, request());

			// then
			attempt.expectResponse();
			assertEquals(1, stub.requests().size());
			Recorded recorded = stub.requests().get(0);
			assertEquals("Bearer secret-key-123", recorded.headers().get("authorization"));
			assertFalse(recorded.path().contains("secret-key-123"));
			assertFalse(recorded.body().contains("secret-key-123"));
			recorded.headers().forEach((name, value) -> {
				if (!name.equals("authorization")) {
					assertFalse(value.contains("secret-key-123"), "header " + name);
				}
			});
		}
	}

	@Test
	@DisplayName("[llm/R1-S6] The answer and the reported token counts are returned")
	void answerAndTokenCounts() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient client = client(stub, "/v1");

			// when
			Attempt attempt = Attempt.of(client, request());

			// then
			LlmResponse response = attempt.expectResponse();
			assertEquals("Hello", response.answer());
			assertEquals(120, response.inputTokens());
			assertEquals(7, response.outputTokens());
		}
	}

	@Test
	@DisplayName("[llm/R1-S7] A validator that accepts ends the call after one request")
	void acceptingValidatorOneRequest() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient client = client(stub, "/v1");
			List<String> seen = new ArrayList<>();

			// when
			Attempt attempt = Attempt.of(client, request(answer -> {
				seen.add(answer);
				return true;
			}));

			// then
			LlmResponse response = attempt.expectResponse();
			assertEquals(List.of("Hello"), seen);
			assertEquals(1, stub.requests().size());
			assertEquals("Hello", response.answer());
			assertEquals(120, response.inputTokens());
			assertEquals(7, response.outputTokens());
		}
	}

	@Test
	@DisplayName("[llm/R1-S8] A successful call is counted by feature and token kind")
	void successfulCallIsCounted() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			SimpleMeterRegistry registry = new SimpleMeterRegistry();
			HttpLlmClient client = new HttpLlmClient(properties(stub.baseUrl() + "/v1"), registry);

			// when
			Attempt attempt = Attempt.of(client, request());

			// then
			attempt.expectResponse();
			assertEquals(1, count(registry, "llm.calls", "feature", FEATURE, "outcome", "ok"));
			assertEquals(120, count(registry, "llm.tokens", "feature", FEATURE, "kind", "input"));
			assertEquals(7, count(registry, "llm.tokens", "feature", FEATURE, "kind", "output"));
		}
	}

	@Test
	@DisplayName("[llm/R1-S9] A trailing slash on the base URL does not double the slash")
	void trailingSlashOnBaseUrl() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 120, 7));
			HttpLlmClient plain = client(stub, "/v1");
			HttpLlmClient slash = client(stub, "/v1/");

			// when
			Attempt first = Attempt.of(plain, request());
			Attempt second = Attempt.of(slash, request());

			// then
			first.expectResponse();
			second.expectResponse();
			assertEquals(2, stub.requests().size());
			assertEquals("POST /v1/chat/completions",
					stub.requests().get(0).method() + " " + stub.requests().get(0).path());
			assertEquals("POST /v1/chat/completions",
					stub.requests().get(1).method() + " " + stub.requests().get(1).path());
		}
	}
}
