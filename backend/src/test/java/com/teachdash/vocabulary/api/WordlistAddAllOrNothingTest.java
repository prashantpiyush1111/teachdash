package com.teachdash.vocabulary.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.WordlistAddApiTest;

/** item-wordlist R3: the per-student limit, set to 4. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=4")
class WordlistAddAllOrNothingTest extends WordlistAddApiTest {

	@Test
	@DisplayName("[item-wordlist/R3-S8] A 409 over the cap adds nothing, not even the words that would fit")
	void aConflictOverTheCapAddsNothing() {
		// given a student with native language "uk", the cap 4, 3 existing entries and a wordlist item with 3 new rows
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "uk");
		var lesson = wordlistLesson(teacher, course, student, "Fruit", 1, "ru", rowsOf("t-", "n1", "n2", "n3"));
		insertEntry(student, teacher, "e1", "t1", "en", "ru");
		insertEntry(student, teacher, "e2", "t2", "en", "ru");
		insertEntry(student, teacher, "e3", "t3", "en", "ru");
		TestClient client = loggedInAs("anna@example.com");

		// when the student posts {"all": true}, and then {"words": ["n1"]}
		Response all = postWords(client, lesson, "{\"all\": true}");
		long afterAll = countEntries(student);
		List<String> textsAfterAll = storedTexts(student).stream().sorted().toList();
		Response one = postWords(client, lesson, "{\"words\": [\"n1\"]}");

		// then the first response is 409 VOCABULARY_LIMIT_REACHED and the student still has exactly the 3 entries
		assertConflict(all, "VOCABULARY_LIMIT_REACHED");
		assertEquals(3, afterAll);
		assertEquals(List.of("e1", "e2", "e3"), textsAfterAll);
		// and the second is 200 with the one entry "n1" added
		assertAdded(one);
		assertEquals(List.of("n1"), addedTexts(one));
	}
}
