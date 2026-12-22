package com.teachdash.vocabulary.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.WordlistAddApiTest;

import static com.teachdash.items.support.WordlistPayloads.row;

/** item-wordlist R3: the per-student limit, set to 5. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=5")
class WordlistAddLimitTest extends WordlistAddApiTest {

	@Test
	@DisplayName("[item-wordlist/R3-S6] The cap counts only new entries; over it nothing is added, at it everything is")
	void theCapCountsOnlyNewEntries() {
		// given the cap 5, a student with native language "uk" and a course with target "en", a wordlist item (language "ru") with the rows w1 to w6 and 2 existing entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var lesson = wordlistLesson(teacher, course, student, "Fruit", 1, "ru",
				rowsOf("t-", "w1", "w2", "w3", "w4", "w5", "w6"));
		insertEntry(student, teacher, "w1", "t-w1", "en", "ru");
		insertEntry(student, teacher, "x", "икс", "en", "ru");
		TestClient client = loggedInAs("anna@example.com");

		// when the student posts three words (total 5), then one more (total would be 6), then two of the existing words
		Response atCap = postWords(client, lesson, "{\"words\": [\"w2\", \"w3\", \"w4\"]}");
		Response overCap = postWords(client, lesson, "{\"words\": [\"w5\"]}");
		Response duplicates = postWords(client, lesson, "{\"words\": [\"w1\", \"w2\"]}");

		// then the first response is 200 with three entries added
		assertAdded(atCap);
		assertEquals(List.of("w2", "w3", "w4"), addedTexts(atCap));
		// and the second is 409 VOCABULARY_LIMIT_REACHED with no errors and no word, and "w5" is not added
		assertConflict(overCap, "VOCABULARY_LIMIT_REACHED");
		overCap.then().body(not(containsString("w5")));
		assertFalse(storedTexts(student).contains("w5"));
		// and the third is 200 with added empty and both words skipped
		assertAdded(duplicates);
		assertEquals(List.of(), addedTexts(duplicates));
		assertSkipped(duplicates, "w1", "w2");
		assertEquals(5, countEntries(student));
	}

	@Test
	@DisplayName("[item-wordlist/R3-S6] A word repeated in one add counts once under the cap and the repeat is skipped")
	void aRepeatedWordCountsOnceUnderTheCap() {
		// given the cap 5, a student holding 4 entries and a wordlist item with the word "w"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var lesson = wordlistLesson(teacher, course, student, "Fruit", 1, "ru", rowsOf("t-", "w", "other"));
		for (String text : List.of("e1", "e2", "e3", "e4")) {
			insertEntry(student, teacher, text, "t-" + text, "en", "ru");
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student posts {"words": ["w", "w"]}
		Response response = postWords(client, lesson, "{\"words\": [\"w\", \"w\"]}");

		// then the response is 200 with "w" added once and the repeat skipped as DUPLICATE
		assertAdded(response);
		assertEquals(List.of("w"), addedTexts(response));
		assertSkipped(response, "w");
		// and the student has 5 entries
		assertEquals(5, countEntries(student));
	}

	@Test
	@DisplayName("[item-wordlist/R3-S7] Two parallel adds near the cap never exceed it")
	void twoParallelAddsNearTheCapNeverExceedIt() throws Exception {
		// given a student with native language "uk", the cap 5 and 3 existing entries, and two wordlist items open
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var first = wordlistLesson(teacher, course, student, "First", 1, "ru", rowsOf("t-", "a1", "a2"));
		var second = wordlistLesson(teacher, course, student, "Second", 2, "ru", rowsOf("t-", "b1", "b2"));
		insertEntry(student, teacher, "e1", "t1", "en", "ru");
		insertEntry(student, teacher, "e2", "t2", "en", "ru");
		insertEntry(student, teacher, "e3", "t3", "en", "ru");
		TestClient firstClient = loggedInAs("anna@example.com");
		TestClient secondClient = loggedInAs("anna@example.com");
		List<Callable<Response>> calls = new ArrayList<>();
		calls.add(() -> postWords(firstClient, first, "{\"all\": true}"));
		calls.add(() -> postWords(secondClient, second, "{\"all\": true}"));

		// when two requests post {"all": true} at the same time, one to each item
		List<Response> responses = Parallel.run(calls);

		// then exactly one response is 200 and the other is 409 VOCABULARY_LIMIT_REACHED
		long ok = responses.stream().filter(r -> r.statusCode() == 200).count();
		assertEquals(1, ok);
		Response winner = responses.get(0).statusCode() == 200 ? responses.get(0) : responses.get(1);
		Response loser = winner == responses.get(0) ? responses.get(1) : responses.get(0);
		assertConflict(loser, "VOCABULARY_LIMIT_REACHED");
		// and the student has exactly 5 entries: the 3 existing and the 2 words of the winner
		assertEquals(5, countEntries(student));
		List<String> expected = new ArrayList<>(List.of("e1", "e2", "e3"));
		expected.addAll(addedTexts(winner));
		assertEquals(2, addedTexts(winner).size());
		assertEquals(expected.stream().sorted().toList(), storedTexts(student).stream().sorted().toList());
	}

	@Test
	@DisplayName("[item-wordlist/R3-S11] The words never reach the logs, traces or metrics")
	void theWordsNeverReachTheLogs() {
		// given a student with the item open holding distinctive words and translations, 3 existing entries under the cap 5, and the log output captured
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var lesson = wordlistLesson(teacher, course, student, "Fruit", 1, "ru", List.of(
				row("Zq-Alpha-5521", "Zq-Tr-Alpha-6632"), row("Zq-Beta-5522", "Zq-Tr-Beta-6633"),
				row("Zq-Gamma-5523", "Zq-Tr-Gamma-6634"), row("Zq-Delta-5524", "Zq-Tr-Delta-6635")));
		insertEntry(student, teacher, "e1", "t1", "en", "ru");
		insertEntry(student, teacher, "e2", "t2", "en", "ru");
		insertEntry(student, teacher, "e3", "t3", "en", "ru");
		TestClient client = loggedInAs("anna@example.com");

		try (LogCapture logs = new LogCapture()) {
			// when the student adds words: a success, a duplicate skip and a 409 over the cap
			Response success = postWords(client, lesson, "{\"words\": [\"Zq-Alpha-5521\"]}");
			Response duplicate = postWords(client, lesson, "{\"words\": [\"Zq-Alpha-5521\"]}");
			Response overCap = postWords(client, lesson, "{\"all\": true}");

			// then the three outcomes are 200, 200 and 409
			assertAdded(success);
			assertAdded(duplicate);
			assertSkipped(duplicate, "Zq-Alpha-5521");
			assertConflict(overCap, "VOCABULARY_LIMIT_REACHED");
			// and the captured log output contains none of the words or translations
			String text = logs.text();
			for (String stored : List.of("Zq-Alpha-5521", "Zq-Beta-5522", "Zq-Gamma-5523", "Zq-Delta-5524",
					"Zq-Tr-Alpha-6632", "Zq-Tr-Beta-6633", "Zq-Tr-Gamma-6634", "Zq-Tr-Delta-6635")) {
				assertFalse(text.contains(stored), "log has " + stored);
			}
			// and the log carries lines of the add with the item id (ids and counts only)
			assertTrue(text.contains(lesson.itemId().toString()), "no log line names the item");
		}
	}

	@Test
	@DisplayName("[item-wordlist/R3-S11] A corrupt stored payload is a 500 that shows no stored value in the response or the logs")
	void aCorruptStoredPayloadIsNotShown() {
		// given a student with the item open and the stored payload of the item corrupted directly, once with a null language and once with a null word
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var lesson = wordlistLesson(teacher, course, student, "Fruit", 1, "ru", rowsOf("Zq-Tr-", "Zq-Corrupt-8841"));
		List<String> corrupt = List.of(
				"{\"translationLanguage\":null,\"words\":[{\"word\":\"Zq-Corrupt-8841\",\"translation\":\"Zq-Tr-8842\"}]}",
				"{\"translationLanguage\":\"ru\",\"words\":[{\"word\":null,\"translation\":\"Zq-Tr-8843\"},"
						+ "{\"word\":\"Zq-Corrupt-8844\",\"translation\":\"Zq-Tr-8845\"}]}");
		TestClient client = loggedInAs("anna@example.com");

		try (LogCapture logs = new LogCapture()) {
			for (String payload : corrupt) {
				jdbc.sql("update items set payload = cast(:payload as jsonb) where id = :id")
						.param("payload", payload)
						.param("id", lesson.itemId())
						.update();

				// when the student posts {"all": true}
				Response response = postWords(client, lesson, "{\"all\": true}");

				// then the response is 500 and its body holds none of the stored values
				response.then().statusCode(500);
				for (String stored : List.of("Zq-Corrupt-8841", "Zq-Tr-8842", "Zq-Tr-8843", "Zq-Corrupt-8844",
						"Zq-Tr-8845")) {
					response.then().body(not(containsString(stored)));
				}
				// and nothing is added
				assertEquals(0, countEntries(student));
			}
			// and the captured log output names the corrupt payload, with no database constraint error, and holds none of the stored values
			String text = logs.text();
			assertTrue(text.contains("Corrupt wordlist payload"), "the guard did not stop the add");
			assertFalse(text.contains("violates not-null constraint"), "the add reached the insert");
			for (String stored : List.of("Zq-Corrupt-8841", "Zq-Tr-8842", "Zq-Tr-8843", "Zq-Corrupt-8844",
					"Zq-Tr-8845")) {
				assertFalse(text.contains(stored), "log has " + stored);
			}
		}
	}
}
