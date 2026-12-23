package com.teachdash.vocabulary.api;

import static com.teachdash.vocabulary.support.Imports.addedTexts;
import static com.teachdash.vocabulary.support.Imports.assertImported;
import static com.teachdash.vocabulary.support.Imports.assertRejected;
import static com.teachdash.vocabulary.support.Imports.assertSkipped;
import static com.teachdash.vocabulary.support.Imports.rejected;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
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
import com.teachdash.vocabulary.support.Imports;
import com.teachdash.vocabulary.support.VocabularyApiTest;

/** vocabulary R10: the per-student limit, set to 3. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=3")
class ImportVocabularyLimitTest extends VocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R10-S9] The cap is all or nothing and counts only the lines to be added")
	void theCapIsAllOrNothingAndCountsOnlyTheLinesToBeAdded() {
		// given the limit 3, a student with one entry "apple" and an assigned course with target language en
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		insertEntry(student, teacher, course, null, null, "apple", "яблоко", null, "en", "ru", Instant.now(clock));
		TestClient client = loggedInAs("anna@example.com");

		// when the student imports the four texts in turn
		Response over = Imports.post(client, course, "pear - груша\nplum - слива\nfig - инжир");
		List<String> afterOver = storedTexts(student);
		Response exact = Imports.post(client, course,
				"apple - яблоко\npear - груша\nplum - слива\nbroken");
		long afterExact = countEntries(student);
		Response full = Imports.post(client, course, "apple - яблоко\nPEAR - груша\nbad");
		Response overAgain = Imports.post(client, course, "apple - яблоко\nkiwi - киви");

		// then the first is 409 VOCABULARY_LIMIT_REACHED with no errors and nothing is added
		assertConflict(over, "VOCABULARY_LIMIT_REACHED");
		assertEquals(List.of("apple"), afterOver);
		// and the second adds pear and plum, skips line 1 and rejects line 4, reaching exactly the cap
		assertImported(exact);
		assertEquals(List.of("pear", "plum"), addedTexts(exact));
		assertSkipped(exact, 1);
		assertRejected(exact, rejected(4, "line", "INVALID_FORMAT"));
		assertEquals(3, afterExact);
		// and the third adds nothing
		assertImported(full);
		assertEquals(List.of(), addedTexts(full));
		assertSkipped(full, 1, 2);
		assertRejected(full, rejected(3, "line", "INVALID_FORMAT"));
		// and the fourth is 409 and kiwi is not stored
		assertConflict(overAgain, "VOCABULARY_LIMIT_REACHED");
		assertEquals(3, countEntries(student));
		assertEquals(false, storedTexts(student).contains("kiwi"));
	}

	@Test
	@DisplayName("[vocabulary/R10-S10] Parallel imports neither duplicate a word nor pass the cap")
	void parallelImportsNeitherDuplicateAWordNorPassTheCap() throws Exception {
		// given the limit 3, students X and Y with assigned courses with target language ru, Y with one entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Russian A2", "en", "ru");
		UUID x = assignedStudent(teacher, course, "Xenia", "x@example.com", "en");
		UUID y = assignedStudent(teacher, course, "Yan", "y@example.com", "en");
		insertEntry(y, teacher, course, null, null, "Сад", "garden", null, "ru", "en", Instant.now(clock));
		List<Callable<Response>> xCalls = new ArrayList<>();
		List<Callable<Response>> yCalls = new ArrayList<>();
		for (String text : List.of("Ёлка - a\nДом - b", "Кот - c\nЛес - d", "Мир - e\nНос - f", "Рот - g\nСон - h")) {
			TestClient xClient = loggedInAs("x@example.com");
			TestClient yClient = loggedInAs("y@example.com");
			xCalls.add(() -> Imports.post(xClient, course, "Ёлка - fir tree\nДом - house"));
			yCalls.add(() -> Imports.post(yClient, course, text));
		}

		// when X sends 4 equal parallel imports and Y 4 parallel imports of different words
		List<Response> xResponses = Parallel.run(xCalls);
		List<Response> yResponses = Parallel.run(yCalls);

		// then all of X's are 200, each word is added exactly once and the other 6 lines are skipped
		List<String> added = new ArrayList<>();
		int skipped = 0;
		for (Response response : xResponses) {
			assertImported(response);
			assertRejected(response);
			added.addAll(addedTexts(response));
			skipped += response.jsonPath().getList("skipped").size();
			assertEquals(2, addedTexts(response).size() + response.jsonPath().getList("skipped").size());
		}
		assertEquals(List.of("Ёлка", "Дом"), added.stream().sorted().toList());
		assertEquals(6, skipped);
		assertEquals(2, countEntries(x));
		// and exactly one of Y's is 200 with 2 entries, the others are 409 and Y has 3 entries
		assertEquals(1, yResponses.stream().filter(r -> r.statusCode() == 200).count());
		for (Response response : yResponses) {
			if (response.statusCode() == 200) {
				assertImported(response);
				assertEquals(2, addedTexts(response).size());
			}
			else {
				assertConflict(response, "VOCABULARY_LIMIT_REACHED");
			}
		}
		assertEquals(3, countEntries(y));
	}
}
