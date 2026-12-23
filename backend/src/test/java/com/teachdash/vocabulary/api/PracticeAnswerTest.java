package com.teachdash.vocabulary.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static com.teachdash.support.EchoCheck.assertLogAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.slf4j.LoggerFactory;

import io.restassured.response.Response;

import com.teachdash.media.support.LogCapture;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.PracticeApiTest;

/** vocabulary R6: a student checks a trainer answer. */
class PracticeAnswerTest extends PracticeApiTest {

	@Test
	@DisplayName("[vocabulary/R6-S1] A right and a wrong answer in both modes have the exact body")
	void aRightAndAWrongAnswerInBothModesHaveTheExactBody() {
		// given a student with native language ru and four en to ru entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID first = student(teacher, "Anna", "anna@example.com", "ru");
		UUID apple = enRu(first, teacher, "apple", "яблоко");
		UUID pear = enRu(first, teacher, "pear", "груша");
		UUID plum = enRu(first, teacher, "plum", "слива");
		UUID fig = enRu(first, teacher, "fig", "инжир");
		// and a second student with native language en and four ru to en entries, none practised
		UUID second = student(teacher, "Ben", "ben@example.com", "en");
		UUID fir = ruEn(second, teacher, "Ёлка", "fir tree");
		UUID house = ruEn(second, teacher, "Дом", "house");
		ruEn(second, teacher, "Кот", "cat");
		ruEn(second, teacher, "Мёд", "honey");
		TestClient anna = loggedInAs("anna@example.com");
		TestClient ben = loggedInAs("ben@example.com");

		// when both post their answers
		List<Response> responses = List.of(
				answer(anna, apple, "TYPE", "apple"),
				answer(anna, pear, "TYPE", "banana"),
				answer(anna, plum, "CHOOSE", "слива"),
				answer(anna, fig, "CHOOSE", "кот"),
				answer(ben, fir, "TYPE", "Ёлка"),
				answer(ben, house, "CHOOSE", "house"));

		// then every response is 200 with no-store, exactly the four properties and these values
		assertResult(responses.get(0), true, "apple", 1, false);
		assertResult(responses.get(1), false, "pear", 0, false);
		assertResult(responses.get(2), true, "слива", 1, false);
		assertResult(responses.get(3), false, "инжир", 0, false);
		assertResult(responses.get(4), true, "Ёлка", 1, false);
		assertResult(responses.get(5), true, "house", 1, false);
	}

	/** One sent answer and the expected word of the response. */
	private record Sent(
			UUID id,
			String mode,
			String answer,
			String expected) {
	}

	@Test
	@DisplayName("[vocabulary/R6-S2] The comparison ignores exactly what gap-fill ignores")
	void theComparisonIgnoresExactlyWhatGapFillIgnores() {
		// given a student with four en to ru entries and one ru to en entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		UUID dont = enRu(student, teacher, "Don't give up!", "Не сдавайся!");
		UUID sun = enRu(student, teacher, "the «Sun» – a star", "Солнце — звезда");
		UUID apple = enRu(student, teacher, "apple", "яблоко");
		UUID more = enRu(student, teacher, "more", "ещё");
		UUID fir = ruEn(student, teacher, "Ещё ёлка", "one more fir tree");
		// and, for a rule that only the pair's other language has: the decimal comma of ru (D17)
		UUID thousand = enRu(student, teacher, "1,000", "тысяча");
		UUID number = ruEn(student, teacher, "Две с половиной тысячи", "2,500");
		ruEn(student, teacher, "Дом", "house");
		ruEn(student, teacher, "Кот", "cat");
		TestClient client = loggedInAs("anna@example.com");
		List<Sent> sent = List.of(
				new Sent(dont, "TYPE", "  don’t\u00a0  GIVE up ", "Don't give up!"),
				new Sent(dont, "TYPE", "Don't give up?!…", "Don't give up!"),
				new Sent(dont, "CHOOSE", "не сдавайся", "Не сдавайся!"),
				new Sent(sun, "TYPE", "the \"sun\" - a star.", "the «Sun» – a star"),
				new Sent(sun, "CHOOSE", "солнце - звезда", "Солнце — звезда"),
				new Sent(apple, "CHOOSE", "Я\u0301БЛОКО.", "яблоко"),
				new Sent(more, "CHOOSE", "еще", "ещё"),
				new Sent(more, "CHOOSE", "еще\u0308", "ещё"),
				new Sent(fir, "TYPE", "еще елка", "Ещё ёлка"),
				new Sent(fir, "TYPE", "ЕЩЁ ЁЛКА!", "Ещё ёлка"),
				new Sent(fir, "TYPE", "Ещё ё\u0301лка", "Ещё ёлка"),
				new Sent(thousand, "TYPE", "1.000", "1,000"),
				new Sent(number, "CHOOSE", "2.500", "2,500"));

		// when the student posts each answer
		List<Response> responses = sent.stream()
				.map(one -> answer(client, one.id(), one.mode(), one.answer()))
				.toList();

		// then every response is 200 with correct true and expected the stored value unchanged
		for (int i = 0; i < sent.size(); i++) {
			Response response = responses.get(i);
			response.then().statusCode(200);
			assertTrue(response.jsonPath().getBoolean("correct"), "not correct: " + sent.get(i).answer());
			assertEquals(sent.get(i).expected(), response.jsonPath().getString("expected"));
		}
	}

	private record Judged(
			UUID id,
			String mode,
			String answer,
			boolean correct,
			String expected) {
	}

	@Test
	@DisplayName("[vocabulary/R6-S3] There is no other leniency, and a language with no settings adds no rule")
	void thereIsNoOtherLeniencyAndALanguageWithNoSettingsAddsNoRule() {
		// given a student with five en to ru entries and four en to uk entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		UUID big = enRu(student, teacher, "big", "большой");
		enRu(student, teacher, "large", "большой");
		UUID apple = enRu(student, teacher, "apple", "яблоко");
		UUID question = enRu(student, teacher, "?", "вопрос");
		UUID milk = enRu(student, teacher, "milk", "молоко");
		UUID ukMilk = insertEntry(student, teacher, "milk", "моло\u0301ко", "en", "uk");
		UUID tree = insertEntry(student, teacher, "tree", "ёлка", "en", "uk");
		insertEntry(student, teacher, "cat", "кіт", "en", "uk");
		insertEntry(student, teacher, "dog", "пес", "en", "uk");
		TestClient client = loggedInAs("anna@example.com");
		List<Judged> sent = List.of(
				new Judged(big, "TYPE", "large", false, "big"),
				new Judged(apple, "TYPE", "aple", false, "apple"),
				new Judged(apple, "TYPE", "apple,", false, "apple"),
				new Judged(apple, "TYPE", "an apple", false, "apple"),
				new Judged(apple, "TYPE", "?!", false, "apple"),
				new Judged(question, "TYPE", "!", false, "?"),
				new Judged(question, "TYPE", "?!", false, "?"),
				new Judged(question, "TYPE", "?", true, "?"),
				new Judged(milk, "CHOOSE", "моло\u0301ко", true, "молоко"),
				new Judged(ukMilk, "CHOOSE", "молоко", false, "моло\u0301ко"),
				new Judged(tree, "CHOOSE", "елка", false, "ёлка"),
				new Judged(tree, "CHOOSE", "ЁЛКА.", true, "ёлка"));

		// when the student posts each answer in order
		List<Response> responses = sent.stream()
				.map(one -> answer(client, one.id(), one.mode(), one.answer()))
				.toList();

		// then every response is 200 and correct is as the rules say
		for (int i = 0; i < sent.size(); i++) {
			Response response = responses.get(i);
			response.then().statusCode(200);
			assertEquals(sent.get(i).correct(), response.jsonPath().getBoolean("correct"),
					"answer " + i + ": " + sent.get(i).answer());
			assertEquals(sent.get(i).expected(), response.jsonPath().getString("expected"));
		}
	}

	@Test
	@DisplayName("[vocabulary/R6-S4] Both modes count to one streak, three is learned and a wrong answer resets")
	void bothModesCountToOneStreakThreeIsLearnedAndAWrongAnswerResets() {
		// given a student with four en to ru entries with different translations, never practised
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		UUID apple = enRu(student, teacher, "apple", "яблоко");
		enRu(student, teacher, "pear", "груша");
		enRu(student, teacher, "plum", "слива");
		enRu(student, teacher, "fig", "инжир");
		TestClient client = loggedInAs("anna@example.com");

		// when the student answers apple right four times, then wrong, then right
		List<Response> responses = new ArrayList<>();
		responses.add(answer(client, apple, "TYPE", "apple"));
		responses.add(answer(client, apple, "CHOOSE", "яблоко"));
		responses.add(answer(client, apple, "TYPE", "apple"));
		responses.add(answer(client, apple, "CHOOSE", "яблоко"));
		responses.add(answer(client, apple, "CHOOSE", "груша"));
		responses.add(answer(client, apple, "TYPE", "apple"));

		// then every response is 200 with these streak and learned values
		List<List<Object>> actual = new ArrayList<>();
		for (Response response : responses) {
			response.then().statusCode(200);
			actual.add(List.of(response.jsonPath().getInt("streak"), response.jsonPath().getBoolean("learned")));
		}
		assertEquals(List.of(
				List.of(1, false),
				List.of(2, false),
				List.of(3, true),
				List.of(3, true),
				List.of(0, false),
				List.of(1, false)), actual);
	}

	/** A raw body and what the 400 must say; a null field means MALFORMED_REQUEST. */
	private record Bad(
			String json,
			String field,
			String code) {
	}

	private static Bad answerCase(String answerJson, String code) {
		return new Bad("{\"mode\":\"TYPE\",\"answer\":" + answerJson + "}", "answer", code);
	}

	private static Bad modeCase(String modeJson, String code) {
		return new Bad("{\"mode\":" + modeJson + ",\"answer\":\"word\"}", "mode", code);
	}

	@Test
	@DisplayName("[vocabulary/R6-S5] A bad body names the field, echoes nothing and changes nothing")
	void aBadBodyNamesTheFieldEchoesNothingAndChangesNothing() {
		// given student X with a ru entry answered right once, alone with its translation
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID x = student(teacher, "Xenia", "x@example.com", "en");
		UUID own = ruEn(x, teacher, "Дом", "house");
		insertState(own, 1, false, true, Instant.now(clock));
		// and student Y of the same teacher with an entry, and an unknown id
		UUID y = student(teacher, "Yan", "y@example.com", "en");
		UUID others = ruEn(y, teacher, "Кот", "cat");
		List<UUID> ids = List.of(own, others, UUID.randomUUID());
		TestClient client = loggedInAs("x@example.com");
		List<Bad> bad = new ArrayList<>();
		bad.add(new Bad("{\"mode\":\"TYPE\"}", "answer", "REQUIRED"));
		bad.add(answerCase("null", "REQUIRED"));
		bad.add(answerCase("\"\"", "REQUIRED"));
		bad.add(answerCase("\"  \\u00a0\"", "REQUIRED"));
		bad.add(answerCase("5", "INVALID_TYPE"));
		bad.add(answerCase("true", "INVALID_TYPE"));
		bad.add(answerCase("[\"секрет\"]", "INVALID_TYPE"));
		bad.add(answerCase("\"" + "Ж".repeat(501) + "\"", "TOO_LONG"));
		bad.add(answerCase("\"секрет\\u0000\"", "INVALID_FORMAT"));
		bad.add(new Bad("{\"answer\":\"word\"}", "mode", "REQUIRED"));
		bad.add(modeCase("\"\"", "REQUIRED"));
		bad.add(modeCase("\"type\"", "INVALID_FORMAT"));
		bad.add(modeCase("\"READ\"", "INVALID_FORMAT"));
		bad.add(modeCase("5", "INVALID_TYPE"));
		bad.add(new Bad("{\"mode\":\"CHOOSE\",\"answer\":\"  \"}", "answer", "REQUIRED"));
		bad.add(new Bad(null, null, null));
		bad.add(new Bad("null", null, null));

		// when X posts, for each of the three ids, {} and every bad body
		List<List<Response>> responses = new ArrayList<>();
		for (UUID id : ids) {
			List<Response> forId = new ArrayList<>();
			forId.add(answerRaw(client, id, "{}"));
			bad.forEach(one -> forId.add(answerRaw(client, id, one.json())));
			responses.add(forId);
		}

		// then every response is 400 with no-store and names the field
		for (List<Response> forId : responses) {
			forId.forEach(response -> response.then()
					.statusCode(400)
					.header("Cache-Control", containsString("no-store")));
			assertValidationFailed(forId.get(0), error("answer", "REQUIRED"), error("mode", "REQUIRED"));
			for (int i = 0; i < bad.size(); i++) {
				Bad one = bad.get(i);
				if (one.field() == null) {
					forId.get(i + 1).then().body("code", equalTo("MALFORMED_REQUEST"));
				}
				else {
					assertValidationFailed(forId.get(i + 1), error(one.field(), one.code()));
				}
			}
		}
		// and the three ids give the same bodies apart from instance, none echoes, and X's streak is still 1
		for (int i = 0; i < bad.size() + 1; i++) {
			assertEquals(withoutInstance(responses.get(0).get(i)), withoutInstance(responses.get(1).get(i)));
			assertEquals(withoutInstance(responses.get(0).get(i)), withoutInstance(responses.get(2).get(i)));
		}
		responses.forEach(forId -> forId.forEach(response -> assertAbsent(response, "секрет", "READ", "Ж")));
		assertEquals(1, states(own).get(0).streak());

		// and 500 letters in TYPE are 200 and wrong
		Response longest = answer(client, own, "TYPE", "Ж".repeat(500));
		longest.then().statusCode(200);
		assertEquals(false, longest.jsonPath().getBoolean("correct"));
		// and a translation of 500 letters is right in CHOOSE in a pair of 4 translations
		String translation = "ж".repeat(500);
		UUID wide = enRu(x, teacher, "wide", translation);
		enRu(x, teacher, "apple", "яблоко");
		enRu(x, teacher, "pear", "груша");
		enRu(x, teacher, "plum", "слива");
		Response chosen = answer(client, wide, "CHOOSE", translation);
		chosen.then().statusCode(200);
		assertEquals(true, chosen.jsonPath().getBoolean("correct"));
		// and a right answer with an extra property streak 3 is 200 with streak 1
		UUID fresh = ruEn(x, teacher, "Сад", "garden");
		Response extra = client.post(practicePath(fresh), fields("mode", "TYPE", "answer", "Сад", "streak", 3));
		extra.then().statusCode(200);
		assertEquals(1, extra.jsonPath().getInt("streak"));
	}

	@Test
	@DisplayName("[vocabulary/R6-S6] Another student's, unknown and malformed ids are not found")
	void anotherStudentsUnknownAndMalformedIdsAreNotFound() {
		// given students X and Y of teacher A and student Z of teacher B, each with an entry
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID x = student(teacherA, "Xenia", "x@example.com", "ru");
		UUID y = student(teacherA, "Yan", "y@example.com", "ru");
		UUID z = student(teacherB, "Zoe", "z@example.com", "ru");
		enRu(x, teacherA, "apple", "яблоко");
		UUID ys = enRu(y, teacherA, "pear", "груша");
		UUID zs = enRu(z, teacherB, "plum", "слива");
		// and Y's and Z's answered right twice
		Instant practised = Instant.now(clock).minusSeconds(60);
		insertState(ys, 2, false, true, practised);
		insertState(zs, 2, false, true, practised);
		List<State> yBefore = states(ys);
		List<State> zBefore = states(zs);
		TestClient client = loggedInAs("x@example.com");

		// when X posts to Y's id, Z's id, an unknown id and "abc"
		List<Response> responses = List.of(
				answer(client, ys, "TYPE", "pear"),
				answer(client, zs, "TYPE", "plum"),
				answer(client, UUID.randomUUID(), "TYPE", "pear"),
				answer(client, "abc", "TYPE", "pear"),
				answer(client, ys, "CHOOSE", "груша"),
				answerRaw(client, "abc", "{}"));

		// then every response is 404 NOT_FOUND with no-store, no errors and no word of Y or Z
		for (Response response : responses) {
			assertNotFoundWithout(response, "pear", "груша", "plum", "слива");
		}
		// and the stored states of Y's and Z's entries are unchanged
		assertEquals(yBefore, states(ys));
		assertEquals(zBefore, states(zs));
	}

	@Test
	@DisplayName("[vocabulary/R6-S7] CHOOSE needs four different translations in the pair, TYPE does not")
	void chooseNeedsFourDifferentTranslationsInThePairTypeDoesNot() {
		// given a student with en to ru entries of three different translations, and a ru to en entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		UUID apple = enRu(student, teacher, "apple", "яблоко");
		enRu(student, teacher, "apple tree", "Яблоко.");
		UUID pear = enRu(student, teacher, "pear", "груша");
		enRu(student, teacher, "plum", "слива");
		ruEn(student, teacher, "Кот", "cat");
		insertState(apple, 1, false, true, Instant.now(clock));
		// and another student with a fourth en to ru translation, which does not count (D17)
		UUID other = student(teacher, "Yan", "y@example.com", "ru");
		enRu(other, teacher, "cherry", "вишня");
		// and the student's entries that share only one language of the pair, which do not count either
		insertEntry(student, teacher, "banana", "Banane", "en", "de");
		insertEntry(student, teacher, "Kirsche", "черешня", "de", "ru");
		List<State> appleBefore = states(apple);
		TestClient client = loggedInAs("anna@example.com");

		// when the student posts CHOOSE answers to apple and pear
		Response chooseApple = answer(client, apple, "CHOOSE", "яблоко");
		Response choosePear = answer(client, pear, "CHOOSE", "груша");

		// then both are 409 NOT_ENOUGH_ENTRIES and neither state changes
		assertConflict(chooseApple, "NOT_ENOUGH_ENTRIES");
		assertConflict(choosePear, "NOT_ENOUGH_ENTRIES");
		assertEquals(appleBefore, states(apple));
		assertEquals(List.of(), states(pear));

		// when the student types pear, and chooses apple after a fourth translation is added
		Response typePear = answer(client, pear, "TYPE", "pear");
		enRu(student, teacher, "fig", "инжир");
		Response chooseAgain = answer(client, apple, "CHOOSE", "яблоко");

		// then TYPE is 200 and right, and CHOOSE is 200 and right with streak 2
		typePear.then().statusCode(200);
		assertEquals(true, typePear.jsonPath().getBoolean("correct"));
		assertResult(chooseAgain, true, "яблоко", 2, false);
	}

	@Test
	@Timeout(value = 90, unit = TimeUnit.SECONDS, threadMode = Timeout.ThreadMode.SEPARATE_THREAD)
	@DisplayName("[vocabulary/R6-S8] Parallel answers lose none, and a parallel delete leaves no state")
	void parallelAnswersLoseNoneAndAParallelDeleteLeavesNoState() throws Exception {
		// given a student with one never practised entry and 10 further entries, and more fresh entries so
		// that the parallel round repeats (D17)
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		List<UUID> fresh = new ArrayList<>();
		for (int i = 0; i < 10; i++) {
			fresh.add(enRu(student, teacher, "apple" + i, "яблоко" + i));
		}
		List<UUID> further = new ArrayList<>();
		for (int i = 0; i < 10; i++) {
			further.add(enRu(student, teacher, "word" + i, "слово" + i));
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student sends 3 parallel right answers to the first entry, and again for each other fresh one
		for (int round = 0; round < fresh.size(); round++) {
			UUID id = fresh.get(round);
			String text = "apple" + round;
			List<Callable<Response>> calls = new ArrayList<>();
			for (int i = 0; i < 3; i++) {
				TestClient own = client.snapshot();
				calls.add(() -> answer(own, id, "TYPE", text));
			}
			List<Response> parallel = Parallel.run(calls);

			// then all are 200 with the streaks 1, 2 and 3, learned only with 3, and 3 is stored
			List<List<Object>> results = new ArrayList<>();
			for (Response response : parallel) {
				response.then().statusCode(200);
				results.add(List.of(response.jsonPath().getInt("streak"), response.jsonPath().getBoolean("learned")));
			}
			results.sort((a, b) -> Integer.compare((int) a.get(0), (int) b.get(0)));
			assertEquals(List.of(List.of(1, false), List.of(2, false), List.of(3, true)), results);
			assertEquals(3, states(id).get(0).streak());
		}

		// when for each further entry a right answer runs in parallel with its delete
		for (int i = 0; i < further.size(); i++) {
			UUID id = further.get(i);
			String text = "word" + i;
			TestClient answering = client.snapshot();
			TestClient deleting = client.snapshot();
			List<Response> pair = Parallel.run(List.of(
					() -> answer(answering, id, "TYPE", text),
					() -> deleting.delete(entryPath(id))));

			// then the delete is 204 and the answer 200 or 404, and nothing of the entry is stored
			pair.get(1).then().statusCode(204);
			int status = pair.get(0).statusCode();
			assertTrue(status == 200 || status == 404, "answer status " + status);
			assertEquals(List.of(), states(id));
		}
		assertEquals(fresh.size(), countEntries(student));
	}

	@Test
	@DisplayName("[vocabulary/R6-S9] Only students with an active session answer, before any 400 or 404")
	void onlyStudentsWithAnActiveSessionAnswerBeforeAny400Or404() {
		// given a teacher, an admin, a deactivated student with an old session and a client with no session
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID owner = student(teacher, "Anna", "anna@example.com", "ru");
		UUID entry = enRu(owner, teacher, "apple", "яблоко");
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		UUID gone = student(teacher, "Gone", "gone@example.com", "ru");
		TestClient deactivated = loggedInAs("gone@example.com");
		setInactive(gone);
		TestClient anonymous = newClient();
		List<TestClient> refused = List.of(teacherClient, admin, deactivated, anonymous);

		// when each posts a valid body and {} to the entry's id, "abc" and an unknown id
		List<List<Response>> responses = new ArrayList<>();
		for (TestClient client : refused) {
			List<Response> own = new ArrayList<>();
			for (Object id : List.of(entry, "abc", UUID.randomUUID())) {
				own.add(answer(client, id, "TYPE", "apple"));
				own.add(answerRaw(client, id, "{}"));
			}
			responses.add(own);
		}
		List<State> afterRefused = states(entry);
		Response allowed = answer(loggedInAs("anna@example.com"), entry, "TYPE", "apple");

		// then the teacher and the admin get 403, the others 401, and the entry has no state
		responses.get(0).forEach(response -> assertForbidden(response));
		responses.get(1).forEach(response -> assertForbidden(response));
		responses.get(2).forEach(response -> assertUnauthenticated(response));
		responses.get(3).forEach(response -> assertUnauthenticated(response));
		assertEquals(List.of(), afterRefused);
		// and the active student's valid request is 200
		allowed.then().statusCode(200);
	}

	@Test
	@DisplayName("[vocabulary/R6-S10] Words and answers are never logged or echoed in an error")
	void wordsAndAnswersAreNeverLoggedOrEchoedInAnError() {
		// given a student with distinctive words in an en to ru pair of 4 translations and a ru to en pair of 1
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		List<String> words = new ArrayList<>();
		List<UUID> ids = new ArrayList<>();
		for (int i = 1; i <= 4; i++) {
			String text = "Zq-Text-551" + i;
			String translation = "Жq-Перевод-661" + i;
			String context = "Zq-Context-771" + i;
			ids.add(insertEntry(student, teacher, null, null, null, text, translation, context, "en", "ru",
					Instant.now(clock).minusSeconds(i)));
			words.addAll(List.of(text, translation, context));
		}
		ids.add(insertEntry(student, teacher, null, null, null, "Жq-Слово-8815", "Zq-Word-9915",
				"Жq-Контекст-7715", "ru", "en", Instant.now(clock)));
		words.addAll(List.of("Жq-Слово-8815", "Zq-Word-9915", "Жq-Контекст-7715"));
		UUID other = student(teacher, "Yan", "y@example.com", "ru");
		UUID others = enRu(other, teacher, "Zq-Other-4421", "Жq-Чужой-4422");
		words.addAll(List.of("Zq-Other-4421", "Жq-Чужой-4422"));
		String right = "zq-text-5511";
		String wrong = "Zq-Wrong-3321";
		String tooLong = "Zq-Long-2221" + "Z".repeat(489);
		int number = 57319113;
		String badMode = "Zq-Mode-Answer-1121";
		words.addAll(List.of(right, wrong, "Zq-Long-2221", String.valueOf(number), badMode));
		TestClient client = loggedInAs("anna@example.com");

		try (LogCapture logs = new LogCapture()) {
			LoggerFactory.getLogger(PracticeAnswerTest.class).info("capture-marker-R6-S10");

			// when the student gets both batches and posts right, wrong and refused answers
			Response choose = batch(client, "mode", "CHOOSE");
			Response type = batch(client, "mode", "TYPE");
			Response correct = answer(client, ids.get(0), "TYPE", right);
			Response incorrect = answer(client, ids.get(1), "TYPE", wrong);
			List<Response> errors = new ArrayList<>();
			errors.add(answer(client, ids.get(0), "TYPE", tooLong));
			errors.add(client.post(practicePath(ids.get(0)), fields("mode", "TYPE", "answer", number)));
			errors.add(answer(client, ids.get(0), "READ", badMode));
			errors.add(answer(client, others, "TYPE", wrong));
			errors.add(answer(client, ids.get(4), "CHOOSE", wrong));
			errors.add(batch(client, "mode", "CHOOSE", "sourceLanguage", "ru", "translationLanguage", "en"));

			// then the outcomes are 200, 400, 404 and 409 as expected
			choose.then().statusCode(200);
			type.then().statusCode(200);
			correct.then().statusCode(200).body("correct", equalTo(true));
			incorrect.then().statusCode(200).body("correct", equalTo(false));
			List<Integer> statuses = errors.stream().map(Response::statusCode).toList();
			assertEquals(List.of(400, 400, 400, 404, 409, 409), statuses);
			// and no error body contains a text, translation, context or answer
			for (Response response : errors) {
				response.then().body("$", not(hasKey("rejectedValue")));
				assertAbsent(response, words.toArray(String[]::new));
			}
			// and the captured log output contains none of them
			String text = logs.text();
			assertTrue(text.contains("capture-marker-R6-S10"), "the log output is not captured");
			// compared without case: a normalised answer, text or translation is lower-cased
			assertLogAbsent(text.toLowerCase(Locale.ROOT),
					words.stream().map(word -> word.toLowerCase(Locale.ROOT)).toArray(String[]::new));
		}
	}
}
