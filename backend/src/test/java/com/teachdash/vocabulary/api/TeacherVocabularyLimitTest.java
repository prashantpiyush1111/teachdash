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
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** vocabulary R5: the per-student limit and the parallel adds of a teacher, the limit set to 2. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=2")
class TeacherVocabularyLimitTest extends TeacherVocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R5-S6] The limit counts all of the student's entries and comes before the duplicate check")
	void theLimitCountsAllOfTheStudentsEntriesAndComesBeforeTheDuplicateCheck() {
		// given the limit set to 2, student X of teacher A with an entry of A and an entry with teacher_id B
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID x = assignedStudent(teacher, course, "Xenia", "x@example.com", "ru");
		UUID apple = insertEntry(x, teacher, course, null, null, "apple", "яблоко", null, "en", "ru",
				Instant.now(clock));
		insertEntry(x, teacherB, null, null, null, "house", "дом", null, "en", "ru", Instant.now(clock));
		// and a student Y of A with no entries, and an assigned course of A for both
		UUID y = assignedStudent(teacher, course, "Yan", "y@example.com", "ru");
		TestClient client = loggedInAs("a@example.com");

		// when A adds a new word for X, adds a word that is also a duplicate for X, and adds a word for Y
		Response newWord = teacherAdd(client, x, course, "pear", "груша");
		Response duplicate = teacherAdd(client, x, course, "APPLE", "яблоко");
		Response other = teacherAdd(client, y, course, "pear", "груша");
		// and deletes the student's own entry of X and adds the new word for X again
		Response deleted = teacherDelete(client, x, apple);
		Response again = teacherAdd(client, x, course, "pear", "груша");

		// then A's first two answers are 409 VOCABULARY_LIMIT_REACHED with no errors
		assertConflict(newWord, "VOCABULARY_LIMIT_REACHED");
		assertConflict(duplicate, "VOCABULARY_LIMIT_REACHED");
		// and Y's is 201, and the last two answers are 204 and 201
		assertCreated(other);
		assertEquals(204, deleted.statusCode());
		assertCreated(again);
		assertEquals(1, countEntries(y));
		assertEquals(2, countEntries(x));
	}

	@Test
	@DisplayName("[vocabulary/R5-S7] Parallel adds cannot make a duplicate or pass the limit")
	void parallelAddsCannotMakeADuplicateOrPassTheLimit() throws Exception {
		// given a student of teacher A with an assigned course with target language ru
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Russian A2", "en", "ru");
		UUID first = assignedStudent(teacher, course, "Anna", "anna@example.com", "en");
		List<Callable<Response>> duplicates = new ArrayList<>();
		for (String text : List.of("Ёлка", "елка", "ЁЛКА", "ЕЛКА", "ёлка")) {
			TestClient client = loggedInAs("a@example.com");
			duplicates.add(() -> teacherAdd(client, first, course, text, "fir tree"));
		}
		// and in a second run a student with one entry, with the limit at 2
		UUID second = assignedStudent(teacher, course, "Boris", "boris@example.com", "en");
		insertEntry(second, teacher, course, null, null, "Дом", "house", null, "ru", "en", Instant.now(clock));
		List<Callable<Response>> limited = new ArrayList<>();
		for (String text : List.of("Кот", "Лес", "Мир", "Сад")) {
			TestClient client = loggedInAs("a@example.com");
			limited.add(() -> teacherAdd(client, second, course, text, "word"));
		}

		// when A sends 5 parallel requests that add "Ёлка", "елка", "ЁЛКА", "ЕЛКА" and "ёлка"
		List<Response> duplicateResponses = Parallel.run(duplicates);
		// and in the second run 4 parallel requests that add four different words
		List<Response> limitedResponses = Parallel.run(limited);

		// then in the first run exactly one response is 201, the others are 409 DUPLICATE_ENTRY and the student has one entry
		assertEquals(1, duplicateResponses.stream().filter(r -> r.statusCode() == 201).count());
		for (Response response : duplicateResponses) {
			if (response.statusCode() != 201) {
				assertConflict(response, "DUPLICATE_ENTRY");
			}
		}
		assertEquals(1, countEntries(first));
		// and in the second exactly one is 201, the others are 409 VOCABULARY_LIMIT_REACHED and the student has 2 entries
		assertEquals(1, limitedResponses.stream().filter(r -> r.statusCode() == 201).count());
		for (Response response : limitedResponses) {
			if (response.statusCode() != 201) {
				assertConflict(response, "VOCABULARY_LIMIT_REACHED");
			}
		}
		assertEquals(2, countEntries(second));
	}
}
