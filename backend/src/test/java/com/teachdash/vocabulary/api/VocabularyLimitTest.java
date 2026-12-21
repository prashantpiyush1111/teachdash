package com.teachdash.vocabulary.api;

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
import com.teachdash.vocabulary.support.VocabularyApiTest;

/** vocabulary R1: the per-student limit, set to 2. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=2")
class VocabularyLimitTest extends VocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R1-S10] The per-student limit counts all of the student's entries")
	void thePerStudentLimitCountsAllOfTheStudentsEntries() {
		// given the limit set to 2, student X with one entry in a pair en to ru and one in a pair ru to en, and student Y with no entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID x = assignedStudent(teacher, course, "Xenia", "x@example.com", "ru");
		UUID y = assignedStudent(teacher, course, "Yan", "y@example.com", "ru");
		UUID apple = insertEntry(x, teacher, course, null, null, "apple", "яблоко", null, "en", "ru",
				Instant.now(clock));
		insertEntry(x, teacher, null, null, null, "Ёлка", "fir tree", null, "ru", "en", Instant.now(clock));
		TestClient xClient = loggedInAs("x@example.com");
		TestClient yClient = loggedInAs("y@example.com");

		// when X adds a new word, X adds a word that is also a duplicate of one of X's entries, Y adds a word
		Response newWord = add(xClient, course, "pear", "груша");
		Response duplicate = add(xClient, course, "APPLE", "яблоко");
		Response other = add(yClient, course, "pear", "груша");
		// and X deletes one entry and adds the new word again
		Response deleted = xClient.delete(entryPath(apple));
		Response again = add(xClient, course, "pear", "груша");

		// then X's first two answers are 409 VOCABULARY_LIMIT_REACHED with no errors (the limit comes before the duplicate check)
		assertConflict(newWord, "VOCABULARY_LIMIT_REACHED");
		assertConflict(duplicate, "VOCABULARY_LIMIT_REACHED");
		// and Y's is 201, and X's last answers are 204 and 201
		assertCreated(other);
		assertEquals(204, deleted.statusCode());
		assertCreated(again);
		assertEquals(1, countEntries(y));
	}

	@Test
	@DisplayName("[vocabulary/R1-S11] Parallel requests at the limit cannot pass it")
	void parallelRequestsAtTheLimitCannotPassIt() throws Exception {
		// given the limit set to 2, a student with one entry and an assigned course with target language ru
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Russian A2", "en", "ru");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "en");
		insertEntry(student, teacher, course, null, null, "Дом", "house", null, "ru", "en", Instant.now(clock));
		List<Callable<Response>> calls = new ArrayList<>();
		for (String text : List.of("Ёлка", "Кот", "Лес", "Мир")) {
			TestClient client = loggedInAs("anna@example.com");
			calls.add(() -> add(client, course, text, "word"));
		}

		// when the student sends 4 parallel requests that add four different words
		List<Response> responses = Parallel.run(calls);

		// then exactly one response is 201, the others are 409 VOCABULARY_LIMIT_REACHED, and the student has exactly 2 entries
		assertEquals(1, responses.stream().filter(r -> r.statusCode() == 201).count());
		for (Response response : responses) {
			if (response.statusCode() != 201) {
				assertConflict(response, "VOCABULARY_LIMIT_REACHED");
			}
		}
		assertEquals(2, countEntries(student));
	}
}
