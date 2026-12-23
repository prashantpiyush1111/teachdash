package com.teachdash.translation.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import ch.qos.logback.classic.Level;
import io.restassured.response.Response;

import com.teachdash.common.ApiException;
import com.teachdash.llm.LlmProperties;
import com.teachdash.llm.support.LlmLogCapture;
import com.teachdash.support.FakeLlmClient;
import com.teachdash.support.TestClient;
import com.teachdash.translation.support.TranslationApiTest;

/** translation R3-S9: the bound on provider calls that run at once. */
@TestPropertySource(properties = "teachdash.translation.max-concurrent-calls=2")
class TranslationConcurrencyTest extends TranslationApiTest {

	private static final String TEXT = "one two three four five six seven eight nine ten";

	private static final Instant NOON = Instant.parse("2030-03-15T12:00:00Z");

	private static final int TIMEOUT_SECONDS = 10;

	@MockitoSpyBean
	private FakeLlmClient spiedProvider;

	@Autowired
	private LlmProperties llmProperties;

	/** How many of the next provider calls stay open until the gate opens; any later call goes straight through. */
	private final AtomicInteger toHold = new AtomicInteger();

	/** One permit for every call that is now open in the provider. */
	private final Semaphore held = new Semaphore(0);

	private final AtomicReference<CountDownLatch> gate = new AtomicReference<>();

	private final AtomicInteger providerCalls = new AtomicInteger();

	@AfterEach
	void restoreClock() {
		testClock().reset();
	}

	private void holdTheNextTwoCalls() {
		gate.set(new CountDownLatch(1));
		toHold.set(2);
	}

	private Future<Response> send(ExecutorService executor, TestClient client, String path, String selection) {
		TestClient copy = client.snapshot();
		return executor.submit(() -> translate(copy, path, selection, TEXT));
	}

	private static Response answer(Future<Response> response) throws Exception {
		return response.get(TIMEOUT_SECONDS * 3L, TimeUnit.SECONDS);
	}

	private static String outcome(Response response) {
		return response.statusCode() == 200 ? "200" : response.statusCode() + " " + response.jsonPath().get("code");
	}

	@Test
	@DisplayName("[translation/R3-S9] No more provider calls run at once than the bound")
	void noMoreProviderCallsRunAtOnceThanTheBound() throws Exception {
		// given
		UUID teacherId = teacher("teacher@example.com", "ru");
		UUID course = createCourse(teacherId, "English", "en", "en");
		Item item = item(teacherId, course, "theory", null, theory(TEXT));
		UUID annaId = student(teacherId, "Anna", "anna@example.com", "ru");
		open(item, annaId);
		UUID benId = student(teacherId, "Ben", "ben@example.com", "ru");
		open(item, benId);
		setClock(NOON);
		setCalls(benId, today(), 200);
		insertCached(expectedKey("en", "ru", llmProperties.model(), "one", TEXT), "один", clock.instant());
		TestClient anna = loggedInAs("anna@example.com");
		TestClient ben = loggedInAs("ben@example.com");
		String path = item.studentPath();
		doAnswer(invocation -> {
			providerCalls.incrementAndGet();
			if (toHold.getAndDecrement() > 0) {
				CountDownLatch open = gate.get();
				held.release();
				open.await(TIMEOUT_SECONDS * 2L, TimeUnit.SECONDS);
			}
			return invocation.callRealMethod();
		}).when(spiedProvider).complete(any());

		// when
		boolean bothHeld;
		Response benOver;
		Response annaOver;
		List<String> refusedLog;
		int providerCallsAfterRefusals;
		List<Integer> countsAfterRefusals;
		long cachedAfterRefusals;
		Response cached;
		List<Response> firstHeld;
		List<Response> overDailyLimit;
		int providerCallsOverDailyLimit;
		Response unexpected;
		boolean bothHeldAgain;
		List<Response> furtherHeld;
		Response overBoundAgain;
		int providerCallsOverBoundAgain;
		int countAfterRefusedAgain;
		ExecutorService executor = Executors.newFixedThreadPool(2);
		try {
			holdTheNextTwoCalls();
			Future<Response> first = send(executor, anna, path, "two");
			Future<Response> second = send(executor, anna, path, "three");
			bothHeld = held.tryAcquire(2, TIMEOUT_SECONDS, TimeUnit.SECONDS);
			// nothing is scripted yet: a call that gets past the bound fails at once and takes no outcome
			try (LlmLogCapture log = new LlmLogCapture()) {
				benOver = translate(ben, path, "four", TEXT);
				annaOver = translate(anna, path, "five", TEXT);
				refusedLog = log.messages(Level.INFO, "TranslationService");
			}
			providerCallsAfterRefusals = providerCalls.get();
			countsAfterRefusals = List.of(calls(annaId, today()), calls(benId, today()));
			cachedAfterRefusals = countRows("translation_cache");
			cached = translate(anna, path, "one", TEXT);

			llm.willAnswer("перевод", 1, 1);
			llm.willFail(new ApiException(HttpStatus.GATEWAY_TIMEOUT, "LLM_TIMEOUT"));
			gate.get().countDown();
			firstHeld = List.of(answer(first), answer(second));

			// as many as the bound: a place kept after a 429 leaves none for the calls below
			int before = providerCalls.get();
			overDailyLimit = List.of(
					translate(ben, path, "six", TEXT),
					translate(ben, path, "seven", TEXT));
			providerCallsOverDailyLimit = providerCalls.get() - before;
			// nothing scripted: the provider throws an unexpected exception
			unexpected = translate(anna, path, "eight", TEXT);

			holdTheNextTwoCalls();
			Future<Response> third = send(executor, anna, path, "nine");
			Future<Response> fourth = send(executor, anna, path, "ten");
			bothHeldAgain = held.tryAcquire(2, TIMEOUT_SECONDS, TimeUnit.SECONDS);
			// a place freed twice after an earlier outcome would let this one more call through
			int beforeAgain = providerCalls.get();
			overBoundAgain = translate(anna, path, "one two", TEXT);
			providerCallsOverBoundAgain = providerCalls.get() - beforeAgain;
			countAfterRefusedAgain = calls(annaId, today());
			llm.willAnswer("перевод", 1, 1);
			llm.willAnswer("перевод", 1, 1);
			gate.get().countDown();
			furtherHeld = List.of(answer(third), answer(fourth));
		}
		finally {
			gate.get().countDown();
			executor.shutdownNow();
		}

		// then both calls over the bound are refused while the two calls are open
		assertTrue(bothHeld);
		assertEquals(List.of("503 LLM_UNAVAILABLE", "503 LLM_UNAVAILABLE"),
				List.of(outcome(benOver), outcome(annaOver)));
		assertEquals(2, providerCallsAfterRefusals);
		// the two counted calls of Anna are the ones still open
		assertEquals(List.of(2, 200), countsAfterRefusals);
		assertEquals(1, cachedAfterRefusals);
		assertEquals(2, refusedLog.size(), refusedLog.toString());
		assertTrue(refusedLog.get(0).contains(benId.toString()), refusedLog.toString());
		assertTrue(refusedLog.get(1).contains(annaId.toString()), refusedLog.toString());
		refusedLog.forEach(line -> assertTrue(line.contains("outcome LLM_UNAVAILABLE"), line));
		assertEquals("200", outcome(cached));
		assertEquals("один", cached.jsonPath().getString("translation"));
		assertEquals(List.of("200", "504 LLM_TIMEOUT"),
				firstHeld.stream().map(TranslationConcurrencyTest::outcome).sorted().toList());
		// and a place is free again after every outcome
		assertEquals(List.of("429 TRANSLATION_LIMIT_REACHED", "429 TRANSLATION_LIMIT_REACHED"),
				overDailyLimit.stream().map(TranslationConcurrencyTest::outcome).toList());
		assertEquals(0, providerCallsOverDailyLimit);
		assertEquals("500 INTERNAL_ERROR", outcome(unexpected));
		assertTrue(bothHeldAgain);
		// the bound still holds after all those outcomes
		assertEquals("503 LLM_UNAVAILABLE", outcome(overBoundAgain));
		assertEquals(0, providerCallsOverBoundAgain);
		// one answered held call and the two that are still open
		assertEquals(3, countAfterRefusedAgain);
		assertEquals(List.of("200", "200"),
				furtherHeld.stream().map(TranslationConcurrencyTest::outcome).toList());
		// one answered held call and the two further ones
		assertEquals(3, calls(annaId, today()));
		assertEquals(200, calls(benId, today()));
		assertEquals(5, providerCalls.get());
		assertEquals(4, countRows("translation_cache"));
	}
}
