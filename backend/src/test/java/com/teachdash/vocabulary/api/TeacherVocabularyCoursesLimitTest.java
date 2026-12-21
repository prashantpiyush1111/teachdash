package com.teachdash.vocabulary.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** vocabulary R9: the course list with the per-student limit set to 1. */
@TestPropertySource(properties = "teachdash.vocabulary.max-per-student=1")
class TeacherVocabularyCoursesLimitTest extends TeacherVocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R9-S2] No usable course gives an empty list, and a full dictionary does not hide a course")
	void noUsableCourseGivesAnEmptyListAndAFullDictionaryDoesNotHideACourse() {
		// given a student of teacher A with native language en and only a course with target language en assigned
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID same = createCourse(teacher, "English B1", "ru", "en");
		UUID first = assignedStudent(teacher, same, "Anna", "anna@example.com", "en");
		// and a second student with native language en, the cap 1, one entry and an assigned course with target ru
		UUID russian = createCourse(teacher, "Russian A2", "en", "ru");
		UUID second = assignedStudent(teacher, russian, "Boris", "boris@example.com", "en");
		insertEntry(second, teacher, russian, null, null, "Дом", "house", null, "ru", "en", Instant.now(clock));
		TestClient client = loggedInAs("a@example.com");

		// when A reads the courses of each student
		Response empty = teacherCourses(client, first);
		Response full = teacherCourses(client, second);

		// then both responses are 200, the first has nativeLanguage "en" and courses []
		empty.then().statusCode(200);
		full.then().statusCode(200);
		assertEquals("en", empty.jsonPath().getString("nativeLanguage"));
		assertEquals(List.of(), empty.jsonPath().getList("courses"));
		// and the second lists the course with nativeLanguage "en"
		assertEquals("en", full.jsonPath().getString("nativeLanguage"));
		assertEquals(List.of(russian.toString()), full.jsonPath().getList("courses.id"));
		assertEquals(1, countEntries(second));
	}
}
