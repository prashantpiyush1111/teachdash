package com.teachdash.translation.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import ch.qos.logback.classic.Level;
import io.micrometer.core.instrument.MeterRegistry;
import io.restassured.response.Response;

import com.teachdash.common.ApiException;
import com.teachdash.llm.LlmProperties;
import com.teachdash.llm.domain.LlmLimitProperties;
import com.teachdash.llm.support.LlmLogCapture;
import com.teachdash.support.FakeLlmClient;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;
import com.teachdash.translation.support.TranslationApiTest;

/** translation R3: the daily call limit, the token limits and no text in errors, logs or metrics. */
class TranslationLimitTest extends TranslationApiTest {

	private static final String TEXT = "one two three four five";

	private static final Instant NOON = Instant.parse("2030-03-15T12:00:00Z");

	@MockitoSpyBean
	private FakeLlmClient spiedProvider;

	@Autowired
	private LlmProperties llmProperties;

	@Autowired
	private LlmLimitProperties llmLimits;

	@Autowired
	private MeterRegistry meters;

	/** Triggers survive the truncation between tests. */
	@AfterEach
	void dropTriggersAndRestoreClock() {
		jdbc.sql("drop trigger if exists zz_refuse_cache_insert on translation_cache").update();
		jdbc.sql("drop trigger if exists zz_refuse_release on translation_usage").update();
		jdbc.sql("drop function if exists zz_refuse_translation_write()").update();
		testClock().reset();
	}

	/** A teacher with an en/en course, one theory item, and a student with native ru who has it open. */
	private record Scene(
			UUID teacherId,
			UUID studentId,
			Item item) {
	}

	private Scene scene(String text) {
		UUID teacherId = teacher("teacher@example.com", "ru");
		UUID course = createCourse(teacherId, "English", "en", "en");
		Item item = item(teacherId, course, "theory", null, theory(text));
		UUID studentId = student(teacherId, "Anna", "anna@example.com", "ru");
		open(item, studentId);
		return new Scene(teacherId, studentId, item);
	}

	private Response ask(TestClient client, String path, String selection) {
		return translate(client, path, selection, TEXT);
	}

	private void willAnswer(int times) {
		for (int i = 0; i < times; i++) {
			llm.willAnswer("перевод", 1, 1);
		}
	}

	private static void willFail(FakeLlmClient provider, HttpStatus status, String code) {
		provider.willFail(new ApiException(status, code));
	}

	private static String outcome(Response response) {
		return response.statusCode() == 200 ? "200" : response.statusCode() + " " + response.jsonPath().get("code");
	}

	private void insertTokens(UUID userId, long tokens) {
		jdbc.sql("""
				insert into llm_usage (id, user_id, feature, model, input_tokens, output_tokens, created_at)
				values (:id, :user, 'import', 'test-model', :tokens, 0, :created)
				""")
				.param("id", UUID.randomUUID())
				.param("user", userId)
				.param("tokens", tokens)
				.param("created", Timestamp.from(clock.instant()))
				.update();
	}

	@Test
	@DisplayName("[translation/R3-S1] The 201st call of a UTC day is refused until midnight")
	void the201stCallOfAUtcDayIsRefusedUntilMidnight() {
		// given
		Scene scene = scene(TEXT);
		UUID other = student(scene.teacherId(), "Other", "other@example.com", "ru");
		open(scene.item(), other);
		setClock(Instant.parse("2030-03-15T10:00:00.500Z"));
		setCalls(scene.studentId(), today(), 199);
		setCalls(scene.teacherId(), today(), 199);
		TestClient anna = loggedInAs("anna@example.com");
		TestClient teacherClient = loggedInAs("teacher@example.com");
		TestClient otherClient = loggedInAs("other@example.com");
		willAnswer(4);
		String studentPath = scene.item().studentPath();
		String teacherPath = scene.item().teacherPath();

		// when
		Response studentLast = ask(anna, studentPath, "one");
		Response studentOver = ask(anna, studentPath, "two");
		Response teacherLast = ask(teacherClient, teacherPath, "three");
		Response teacherOver = ask(teacherClient, teacherPath, "four");
		int requestsBeforeOthers = llm.requests().size();
		Response otherUser = ask(otherClient, studentPath, "five");
		setClock(Instant.parse("2030-03-16T00:00:00Z"));
		Response nextDay = ask(loggedInAs("anna@example.com"), studentPath, "two");

		// then
		studentLast.then().statusCode(200);
		assertEquals("429 TRANSLATION_LIMIT_REACHED", outcome(studentOver));
		assertEquals("50400", studentOver.header("Retry-After"));
		teacherLast.then().statusCode(200);
		assertEquals("429 TRANSLATION_LIMIT_REACHED", outcome(teacherOver));
		assertEquals("50400", teacherOver.header("Retry-After"));
		assertEquals(2, requestsBeforeOthers);
		otherUser.then().statusCode(200);
		nextDay.then().statusCode(200);
		assertEquals(4, llm.requests().size());
	}

	@Test
	@DisplayName("[translation/R3-S2] Parallel requests never exceed the limit")
	void parallelRequestsNeverExceedTheLimit() throws Exception {
		// given
		Scene scene = scene(TEXT);
		setClock(NOON);
		setCalls(scene.studentId(), today(), 198);
		TestClient anna = loggedInAs("anna@example.com");
		willAnswer(5);
		List<Callable<Response>> calls = new ArrayList<>();
		for (String selection : List.of("one", "two", "three", "four", "five")) {
			TestClient client = anna.snapshot();
			calls.add(() -> ask(client, scene.item().studentPath(), selection));
		}

		// when
		List<Response> responses = Parallel.run(calls);

		// then
		assertEquals(
				List.of("200", "200", "429 TRANSLATION_LIMIT_REACHED", "429 TRANSLATION_LIMIT_REACHED",
						"429 TRANSLATION_LIMIT_REACHED"),
				responses.stream().map(TranslationLimitTest::outcome).sorted().toList());
		assertEquals(2, llm.requests().size());
		assertEquals(200, calls(scene.studentId(), today()));
	}

	@Test
	@DisplayName("[translation/R3-S3] Failed and refused requests do not count")
	void failedAndRefusedRequestsDoNotCount() {
		// given
		Scene scene = scene(TEXT);
		UUID plain = createCourse(scene.teacherId(), "History", "en", null);
		Item plainItem = item(scene.teacherId(), plain, "theory", null, theory(TEXT));
		open(plainItem, scene.studentId());
		UUID late = student(scene.teacherId(), "Late", "late@example.com", "ru");
		open(scene.item(), late);
		setClock(NOON);
		LocalDate day = today();
		setCalls(scene.studentId(), day, 199);
		TestClient anna = loggedInAs("anna@example.com");
		String path = scene.item().studentPath();
		String tooLong = "я".repeat(501);

		// when
		List<Response> failed = new ArrayList<>();
		willFail(llm, HttpStatus.SERVICE_UNAVAILABLE, "LLM_UNAVAILABLE");
		failed.add(ask(anna, path, "one"));
		willFail(llm, HttpStatus.GATEWAY_TIMEOUT, "LLM_TIMEOUT");
		failed.add(ask(anna, path, "two"));
		willFail(llm, HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
		failed.add(ask(anna, path, "three"));
		llm.willAnswer(tooLong, 1, 1);
		llm.willAnswer(tooLong, 1, 1);
		failed.add(ask(anna, path, "four"));
		// nothing scripted: the provider throws
		failed.add(ask(anna, path, "five"));
		long cachedAfterFailures = countRows("translation_cache");
		List<Response> refused = List.of(
				ask(anna, path, "one three"),
				ask(anna, studentPath(scene.item().courseId(), scene.item().lessonId(), UUID.randomUUID()), "one"),
				ask(anna, plainItem.studentPath(), "one"));
		willAnswer(1);
		Response answered = ask(anna, path, "one");

		// a call reserved before midnight that fails after it
		setClock(Instant.parse("2030-03-15T23:59:59Z"));
		setCalls(late, day, 199);
		setCalls(late, day.plusDays(1), 5);
		TestClient lateClient = loggedInAs("late@example.com");
		willFail(llm, HttpStatus.GATEWAY_TIMEOUT, "LLM_TIMEOUT");
		doAnswer(invocation -> {
			testClock().advance(Duration.ofSeconds(2));
			return invocation.callRealMethod();
		}).when(spiedProvider).complete(any());
		Response lateFailure = ask(lateClient, path, "two");

		// then
		assertEquals(
				List.of("503 LLM_UNAVAILABLE", "504 LLM_TIMEOUT", "502 LLM_PROVIDER_ERROR", "502 LLM_BAD_ANSWER",
						"500 INTERNAL_ERROR"),
				failed.stream().map(TranslationLimitTest::outcome).toList());
		assertEquals(0, cachedAfterFailures);
		assertEquals(List.of("400 VALIDATION_FAILED", "404 NOT_FOUND", "409 TRANSLATION_NOT_APPLICABLE"),
				refused.stream().map(TranslationLimitTest::outcome).toList());
		answered.then().statusCode(200);
		assertEquals(200, calls(scene.studentId(), day));
		assertEquals("504 LLM_TIMEOUT", outcome(lateFailure));
		assertEquals(199, calls(late, day));
		assertEquals(5, calls(late, day.plusDays(1)));
	}

	@Test
	@DisplayName("[translation/R3-S4] The token limits of the model pass through after the call limit")
	void theTokenLimitsOfTheModelPassThroughAfterTheCallLimit() {
		// given
		Scene scene = scene(TEXT);
		UUID second = student(scene.teacherId(), "Second", "second@example.com", "ru");
		open(scene.item(), second);
		UUID spender = teacher("spender@example.com", "ru");
		setClock(NOON);
		insertTokens(scene.studentId(), llmLimits.dailyTokens().student());
		insertTokens(spender, llmLimits.globalDailyTokens());
		setCalls(scene.studentId(), today(), 7);
		setCalls(second, today(), 3);
		TestClient anna = loggedInAs("anna@example.com");
		TestClient secondClient = loggedInAs("second@example.com");
		willAnswer(3);
		String path = scene.item().studentPath();

		// when
		Response ownLimit = ask(anna, path, "one");
		Response globalCap = ask(secondClient, path, "two");
		List<Integer> countsAfter = List.of(calls(scene.studentId(), today()), calls(second, today()));
		setCalls(scene.studentId(), today(), 200);
		Response callLimit = ask(anna, path, "three");

		// then
		assertEquals("429 LLM_LIMIT_REACHED", outcome(ownLimit));
		assertNotNull(ownLimit.header("Retry-After"));
		assertEquals("503 LLM_BUDGET_EXHAUSTED", outcome(globalCap));
		assertEquals("429 TRANSLATION_LIMIT_REACHED", outcome(callLimit));
		assertEquals(List.of(), llm.requests());
		assertEquals(List.of(7, 3), countsAfter);
		assertEquals(200, calls(scene.studentId(), today()));
	}

	@Test
	@DisplayName("[translation/R3-S5] A cache hit is served at every limit and without a provider")
	void aCacheHitIsServedAtEveryLimitAndWithoutAProvider() {
		// given
		Scene scene = scene(TEXT);
		setClock(NOON);
		insertCached(expectedKey("en", "ru", llmProperties.model(), "one", TEXT), "один", clock.instant());
		setCalls(scene.studentId(), today(), 200);
		insertTokens(scene.studentId(), llmLimits.globalDailyTokens() + llmLimits.dailyTokens().student());
		TestClient anna = loggedInAs("anna@example.com");
		willFail(llm, HttpStatus.SERVICE_UNAVAILABLE, "LLM_UNAVAILABLE");

		// when
		Response cached = ask(anna, scene.item().studentPath(), "one");
		int requestsOfCached = llm.requests().size();
		Response fresh = ask(anna, scene.item().studentPath(), "two");

		// then
		cached.then().statusCode(200);
		assertEquals("один", cached.jsonPath().getString("translation"));
		assertEquals(0, requestsOfCached);
		assertEquals("429 TRANSLATION_LIMIT_REACHED", outcome(fresh));
		assertEquals(List.of(), llm.requests());
		assertEquals(200, calls(scene.studentId(), today()));
	}

	@Test
	@DisplayName("[translation/R3-S7] A failed storage write never loses the answer or the error")
	void aFailedStorageWriteNeverLosesTheAnswerOrTheError() {
		// given
		Scene scene = scene(TEXT);
		setClock(NOON);
		TestClient anna = loggedInAs("anna@example.com");
		jdbc.sql("""
				create or replace function zz_refuse_translation_write() returns trigger language plpgsql as
				$$ begin raise exception 'zz-db-refused'; end $$
				""").update();
		String path = scene.item().studentPath();

		// when
		Response unsaved;
		List<String> unsavedLog;
		jdbc.sql("""
				create trigger zz_refuse_cache_insert before insert on translation_cache
				for each row execute function zz_refuse_translation_write()
				""").update();
		llm.willAnswer("секретный-перевод", 1, 1);
		try (LlmLogCapture log = new LlmLogCapture()) {
			unsaved = ask(anna, path, "three");
			unsavedLog = log.allMessages();
		}
		jdbc.sql("drop trigger zz_refuse_cache_insert on translation_cache").update();
		jdbc.sql("""
				create trigger zz_refuse_release before update on translation_usage
				for each row when (new.calls < old.calls) execute function zz_refuse_translation_write()
				""").update();
		willFail(llm, HttpStatus.GATEWAY_TIMEOUT, "LLM_TIMEOUT");
		Response unreleased;
		List<String> unreleasedLog;
		try (LlmLogCapture log = new LlmLogCapture()) {
			unreleased = ask(anna, path, "four");
			unreleasedLog = log.allMessages();
		}

		// then
		unsaved.then().statusCode(200);
		assertEquals("секретный-перевод", unsaved.jsonPath().getString("translation"));
		assertEquals("504 LLM_TIMEOUT", outcome(unreleased));
		for (List<String> log : List.of(unsavedLog, unreleasedLog)) {
			// the line of a failed write names the class of the exception
			assertEquals(1, log.stream().filter(line -> line.contains("Exception")).count(), log.toString());
			for (String text : List.of("three", "four", TEXT, "секретный-перевод", "zz-db-refused")) {
				assertTrue(log.stream().noneMatch(line -> line.contains(text)), text + " in " + log);
			}
		}
	}

	@Test
	@DisplayName("[translation/R3-S8] No text reaches logs, metrics or error bodies")
	void noTextReachesLogsMetricsOrErrorBodies() {
		// given
		String context = "zebraword quokka lives here by the river";
		Scene scene = scene(context);
		UUID plain = createCourse(scene.teacherId(), "History", "en", null);
		Item plainItem = item(scene.teacherId(), plain, "theory", null, theory(context));
		open(plainItem, scene.studentId());
		setClock(NOON);
		TestClient anna = loggedInAs("anna@example.com");
		String path = scene.item().studentPath();
		String unknown = studentPath(scene.item().courseId(), scene.item().lessonId(), UUID.randomUUID());
		String reply = "наутилус";
		String longReply = (reply + " ").repeat(80);
		List<String> markers = List.of("zebraword", "quokka", reply, "from English into Russian");

		// when
		List<Response> responses = new ArrayList<>();
		List<List<String>> successLogs = new ArrayList<>();
		List<String> allLog;
		List<String> outcomeLog;
		try (LlmLogCapture log = new LlmLogCapture()) {
			llm.willAnswer(reply, 1, 1);
			int before = 0;
			for (int i = 0; i < 2; i++) {
				responses.add(translate(anna, path, "zebraword quokka", context));
				List<String> info = log.messages(Level.INFO, "");
				successLogs.add(info.subList(before, info.size()));
				before = info.size();
			}
			responses.add(anna.post(path, "zebraword quokka {"));
			responses.add(anna.post(path, "\"zebraword quokka\""));
			responses.add(translate(anna, path, "zebraword ".repeat(11).strip(), context));
			responses.add(translate(anna, path, "quokka", "zebraword quokka missing"));
			responses.add(translate(anna, unknown, "quokka", context));
			responses.add(translate(anna, plainItem.studentPath(), "quokka", context));
			setCalls(scene.studentId(), today(), 200);
			responses.add(translate(anna, path, "quokka", context));
			setCalls(scene.studentId(), today(), 0);
			willFail(llm, HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
			responses.add(translate(anna, path, "quokka lives", context));
			llm.willAnswer(longReply, 1, 1);
			llm.willAnswer(longReply, 1, 1);
			responses.add(translate(anna, path, "zebraword", context));
			responses.add(translate(anna, path, "quokka", context));
			allLog = log.allMessages();
			outcomeLog = log.messages(Level.INFO, "TranslationService");
		}

		// then
		assertEquals(
				List.of("200", "200", "400 MALFORMED_REQUEST", "400 MALFORMED_REQUEST", "400 VALIDATION_FAILED",
						"400 VALIDATION_FAILED", "404 NOT_FOUND", "409 TRANSLATION_NOT_APPLICABLE",
						"429 TRANSLATION_LIMIT_REACHED", "502 LLM_PROVIDER_ERROR", "502 LLM_BAD_ANSWER",
						"500 INTERNAL_ERROR"),
				responses.stream().map(TranslationLimitTest::outcome).toList());
		List<String> errorBodies = responses.stream()
				.filter(response -> response.statusCode() != 200)
				.map(Response::asString)
				.toList();
		List<String> tags = meters.getMeters().stream()
				.flatMap(meter -> meter.getId().getTags().stream())
				.map(tag -> tag.getValue())
				.toList();
		assertFalse(allLog.isEmpty());
		assertFalse(tags.isEmpty());
		assertEquals(10, errorBodies.size());
		assertFalse(llm.requests().isEmpty());
		assertAll(IntStream.range(0, markers.size()).mapToObj(i -> () -> {
			String marker = markers.get(i).toLowerCase(Locale.ROOT);
			for (List<String> searched : List.of(allLog, tags, errorBodies)) {
				assertTrue(searched.stream().noneMatch(text -> text.toLowerCase(Locale.ROOT).contains(marker)),
						marker + " in " + searched);
			}
		}));
		Pattern uuid = Pattern.compile("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}");
		Map<Integer, String> cached = Map.of(0, "false", 1, "true");
		for (int i = 0; i < 2; i++) {
			List<String> lines = successLogs.get(i).stream()
					.filter(line -> line.contains(scene.studentId().toString())
							&& line.contains(scene.item().itemId().toString()))
					.toList();
			assertEquals(1, lines.size(), successLogs.get(i).toString());
			String line = uuid.matcher(lines.get(0)).replaceAll("");
			// 2 words of the selection and 7 of the context
			assertTrue(Pattern.compile("(?<!\\d)2(?!\\d)").matcher(line).find(), line);
			assertTrue(Pattern.compile("(?<!\\d)7(?!\\d)").matcher(line).find(), line);
			assertTrue(line.contains("OK"), line);
			assertTrue(line.contains(cached.get(i)), line);
		}
		// a refused or failed call logs one line too, with the error code as its outcome
		for (String code : List.of("TRANSLATION_LIMIT_REACHED", "LLM_PROVIDER_ERROR", "INTERNAL_ERROR")) {
			assertEquals(1, outcomeLog.stream()
					.filter(line -> line.contains(code)
							&& line.contains(scene.studentId().toString())
							&& line.contains(scene.item().itemId().toString()))
					.count(), code + " in " + outcomeLog);
		}
	}
}
