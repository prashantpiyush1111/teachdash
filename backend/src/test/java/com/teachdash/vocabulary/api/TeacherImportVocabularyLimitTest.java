package com.teachdash.vocabulary.api;

import static com.teachdash.vocabulary.support.Imports.addedTexts;
import static com.teachdash.vocabulary.support.Imports.assertImported;
import static com.teachdash.vocabulary.support.Imports.assertRejected;
import static com.teachdash.vocabulary.support.Imports.assertSkipped;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.Imports;
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** vocabulary R11: the per-student limit, set to 3. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=3")
class TeacherImportVocabularyLimitTest extends TeacherVocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R11-S4] The cap counts all of the student's entries and is all or nothing")
	void theCapCountsAllOfTheStudentsEntriesAndIsAllOrNothing() {
		// given the limit 3, a student with an own entry and one of teacher B, and a course with target language en
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		insertEntry(student, teacher, "apple", "яблоко", "en", "ru");
		insertEntry(student, teacherB, "pear", "груша", "en", "ru");
		TestClient client = loggedInAs("a@example.com");

		// when A imports two new words, and then one new word with the word of B's entry
		Response over = Imports.teacherPost(client, student, course, "plum - слива\nfig - инжир");
		long afterOver = countEntries(student);
		Response mixed = Imports.teacherPost(client, student, course, "kiwi - киви\npear - груша");

		// then the first is 409 VOCABULARY_LIMIT_REACHED with no errors and nothing is added
		assertConflict(over, "VOCABULARY_LIMIT_REACHED");
		assertEquals(2, afterOver);
		// and the second adds one entry, skips line 2, and the student has 3 entries
		assertImported(mixed);
		assertEquals(List.of("kiwi"), addedTexts(mixed));
		assertSkipped(mixed, 2);
		assertRejected(mixed);
		assertEquals(3, countEntries(student));
	}
}
