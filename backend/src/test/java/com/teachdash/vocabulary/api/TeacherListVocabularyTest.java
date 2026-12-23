package com.teachdash.vocabulary.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** vocabulary R4: a teacher lists the entries of an own student. */
class TeacherListVocabularyTest extends TeacherVocabularyApiTest {

	@Test
	@DisplayName("[vocabulary/R4-S1] The list shows the student's and the teacher's own entries with the exact properties")
	void theListShowsTheStudentsAndTheTeachersOwnEntriesWithTheExactProperties() {
		// given teacher A, a student of A with native language ru and a course of A with target language en
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacher, "English B1", "ru", "en");
		UUID first = assignedStudent(teacher, english, "Anna", "anna@example.com", "ru");
		// and a course of A with target language ru for a second student of A with native language en
		UUID russian = createCourse(teacher, "Russian A2", "en", "ru");
		UUID second = assignedStudent(teacher, russian, "Boris", "boris@example.com", "en");
		// and the entries "apple" (student), "pear" (A) for the first student and "Ёлка" (A) for the second
		Instant now = Instant.now(clock);
		insertEntryAddedBy("STUDENT", first, teacher, english, null, null, "apple", "яблоко", null, "en", "ru",
				now.minusSeconds(2));
		insertEntryAddedBy("TEACHER", first, teacher, english, null, null, "pear", "груша", null, "en", "ru",
				now.minusSeconds(1));
		insertEntryAddedBy("TEACHER", second, teacher, russian, null, null, "Ёлка", "fir tree", null, "ru", "en", now);
		TestClient client = loggedInAs("a@example.com");

		// when A lists the entries of each student
		Response firstList = teacherList(client, first);
		Response secondList = teacherList(client, second);

		// then both responses are 200 with no-store
		firstList.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		secondList.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		// and the first has total 2 and 2 items, "apple" added by STUDENT and "pear" added by TEACHER
		assertEquals(2, firstList.jsonPath().getInt("total"));
		assertEquals(2, firstList.jsonPath().getList("items").size());
		assertEquals("STUDENT", itemWithText(firstList, "apple").get("addedBy"));
		assertEquals("TEACHER", itemWithText(firstList, "pear").get("addedBy"));
		// and each item has exactly the properties of an R1 response and practice, null
		for (Map<String, Object> item : firstList.jsonPath().<Map<String, Object>>getList("items")) {
			assertEquals(LIST_ITEM_PROPERTIES, item.keySet());
			assertNull(item.get("practice"));
		}
		// and the second has total 1, "Ёлка" unchanged with ru and en
		assertEquals(1, secondList.jsonPath().getInt("total"));
		assertEquals(List.of("Ёлка"), textsOf(secondList));
		assertEquals(LIST_ITEM_PROPERTIES, itemWithText(secondList, "Ёлка").keySet());
		assertNull(itemWithText(secondList, "Ёлка").get("practice"));
		assertEquals("fir tree", itemWithText(secondList, "Ёлка").get("translation"));
		assertEquals("ru", itemWithText(secondList, "Ёлка").get("sourceLanguage"));
		assertEquals("en", itemWithText(secondList, "Ёлка").get("translationLanguage"));
	}

	@Test
	@DisplayName("[vocabulary/R4-S2] Paging, search, filters and order follow R2")
	void pagingSearchFiltersAndOrderFollowR2() {
		// given a student of teacher A with an assigned course, two open lessons and 25 entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		UUID l1 = openLessonWithItem(teacher, course, student, "L1", 1).lessonId();
		UUID l2 = openLessonWithItem(teacher, course, student, "L2", 2).lessonId();
		Instant base = Instant.now(clock);
		insertEntry(student, teacher, course, l1, null, "L1-a", "t", null, "en", "ru", base);
		insertEntry(student, teacher, course, null, null, "Ёлка", "fir tree", null, "ru", "en", base.plusSeconds(1));
		insertEntry(student, teacher, course, l2, null, "L2-a", "t", null, "en", "ru", base.plusSeconds(2));
		insertEntry(student, teacher, course, l1, null, "L1-b", "t", null, "en", "ru", base.plusSeconds(3));
		insertEntry(student, teacher, course, null, null, "pineapple", "ананас", "A sweet fruit", "en", "ru",
				base.plusSeconds(4));
		insertEntry(student, teacher, course, l2, null, "L2-b", "t", null, "en", "ru", base.plusSeconds(5));
		insertEntry(student, teacher, course, null, null, "ЕЛЬ", "spruce", null, "ru", "en", base.plusSeconds(6));
		for (int i = 0; i < 18; i++) {
			insertEntry(student, teacher, null, null, null, "word" + i, "слово" + i, null, "en", "ru",
					base.minusSeconds(1000 + i));
		}
		TestClient client = loggedInAs("a@example.com");

		// when A lists with size 10 and page 0, 1 and 2, with no parameters
		Response page0 = teacherList(client, student, "size", "10", "page", "0");
		Response page1 = teacherList(client, student, "size", "10", "page", "1");
		Response page2 = teacherList(client, student, "size", "10", "page", "2");
		Response defaults = teacherList(client, student);
		// and with page -1, size 101 and courseId "abc"
		Response negativePage = teacherList(client, student, "page", "-1");
		Response hugeSize = teacherList(client, student, "size", "101");
		Response malformedCourse = teacherList(client, student, "courseId", "abc");
		// and with q "  ананас  ", "SWEET" and "елка"
		Response translation = teacherList(client, student, "q", "  ананас  ");
		Response sweet = teacherList(client, student, "q", "SWEET");
		Response yo = teacherList(client, student, "q", "елка");
		// and with courseId, with lessonId, and with q of 201 Cyrillic letters
		Response byCourse = teacherList(client, student, "courseId", course.toString());
		Response byLesson = teacherList(client, student, "lessonId", l1.toString());
		Response longQuery = teacherList(client, student, "q", "Ж".repeat(201));

		// then the pages have 10, 10 and 5 items and total 25 with all items different
		for (Response page : List.of(page0, page1, page2)) {
			page.then().statusCode(200);
			assertEquals(25, page.jsonPath().getInt("total"));
		}
		assertEquals(10, page0.jsonPath().getList("items").size());
		assertEquals(10, page1.jsonPath().getList("items").size());
		assertEquals(5, page2.jsonPath().getList("items").size());
		Set<String> ids = new HashSet<>();
		for (Response page : List.of(page0, page1, page2)) {
			ids.addAll(page.jsonPath().getList("items.id"));
		}
		assertEquals(25, ids.size());
		// and the list with no parameters has 20 items
		defaults.then().statusCode(200);
		assertEquals(20, defaults.jsonPath().getList("items").size());
		// and the bad parameters are 400 VALIDATION_FAILED with the exact errors
		assertValidationFailed(negativePage, error("page", "INVALID_FORMAT"));
		assertValidationFailed(hugeSize, error("size", "INVALID_FORMAT"));
		assertValidationFailed(malformedCourse, error("courseId", "INVALID_TYPE"));
		// and the searches match as in R2-S3 and R2-S4
		assertEquals(List.of("pineapple"), textsOf(translation));
		assertEquals(1, translation.jsonPath().getInt("total"));
		assertEquals(List.of("pineapple"), textsOf(sweet));
		assertEquals(List.of("Ёлка"), textsOf(yo));
		assertEquals(1, yo.jsonPath().getInt("total"));
		// and the filtered lists hold only matching entries in the order of R2-S5
		assertEquals(List.of("L2-b", "L2-a", "L1-b", "L1-a", "ЕЛЬ", "pineapple", "Ёлка"), textsOf(byCourse));
		assertEquals(7, byCourse.jsonPath().getInt("total"));
		assertEquals(List.of("L1-b", "L1-a"), textsOf(byLesson));
		assertEquals(2, byLesson.jsonPath().getInt("total"));
		// and the q of 201 is 400 TOO_LONG on q, and no body contains "Ж"
		assertValidationFailed(longQuery, error("q", "TOO_LONG"));
		for (Response bad : List.of(negativePage, hugeSize, malformedCourse, longQuery)) {
			assertAbsent(bad, "Ж", "abc");
		}
	}

	@Test
	@DisplayName("[vocabulary/R4-S3] Another teacher's student and another teacher's entries are not visible")
	void anotherTeachersStudentAndAnotherTeachersEntriesAreNotVisible() {
		// given teachers A and B, a student X of A with an entry of A and an entry with teacher_id B, and a student Z of B
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseA = createCourse(teacherA, "English B1", "ru", "en");
		UUID courseB = createCourse(teacherB, "English B2", "ru", "en");
		UUID x = assignedStudent(teacherA, courseA, "Xenia", "x@example.com", "ru");
		UUID z = assignedStudent(teacherB, courseB, "Zoya", "z@example.com", "ru");
		insertEntry(x, teacherA, courseA, null, null, "apple", "яблоко", null, "en", "ru", Instant.now(clock));
		insertEntry(x, teacherB, courseB, null, null, "kiwi", "киви", null, "en", "ru", Instant.now(clock));
		insertEntry(z, teacherB, courseB, null, null, "zulu", "зулу", null, "en", "ru", Instant.now(clock));
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");

		// when A lists X's entries, with q of the text of B's entry, lists Z's entries, an unknown student and "abc"
		Response own = teacherList(clientA, x);
		Response search = teacherList(clientA, x, "q", "kiwi");
		Response foreign = teacherList(clientA, z);
		Response unknown = teacherList(clientA, UUID.randomUUID());
		Response malformed = teacherList(clientA, "abc");
		// and B lists X's entries
		Response byB = teacherList(clientB, x);
		// and A lists Z's entries with page "abc" and size "abc"
		Response foreignPage = teacherList(clientA, z, "page", "abc");
		Response foreignSize = teacherList(clientA, z, "size", "abc");
		// and A lists X's entries with page "abc"
		Response ownPage = teacherList(clientA, x, "page", "abc");

		// then A's first list is 200 with only the entry with teacher_id A and total 1
		own.then().statusCode(200);
		assertEquals(List.of("apple"), textsOf(own));
		assertEquals(1, own.jsonPath().getInt("total"));
		// and the search is 200 with empty items and total 0
		search.then().statusCode(200);
		assertEquals(0, search.jsonPath().getList("items").size());
		assertEquals(0, search.jsonPath().getInt("total"));
		// and the other three and B's list are 404 NOT_FOUND with no-store and a body that names no student
		assertNotFoundWithout(foreign, z.toString(), "Zoya", "z@example.com", "zulu");
		assertNotFoundWithout(unknown, "Zoya", "Xenia");
		assertNotFoundWithout(malformed, "Zoya", "Xenia");
		assertNotFoundWithout(byB, x.toString(), "Xenia", "x@example.com", "apple", "kiwi");
		// and the lists of Z with a bad page or size are 404 too, and the own one is 400 INVALID_TYPE on page
		assertNotFoundWithout(foreignPage, "Zoya", "zulu");
		assertNotFoundWithout(foreignSize, "Zoya", "zulu");
		assertValidationFailed(ownPage, error("page", "INVALID_TYPE"));
	}

	@Test
	@DisplayName("[vocabulary/R4-S4] Only a teacher with an active session lists, before any 400 or 404")
	void onlyATeacherWithAnActiveSessionListsBeforeAny400Or404() {
		// given a logged-in teacher, a logged-in admin, a student with an active session, a deactivated teacher and a visitor
		UUID owner = createTeacher("a@example.com", TEACHER_PASSWORD);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		UUID active = student(owner, "Anna", "anna@example.com", "ru");
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = deactivatedTeacherClient("old@example.com");
		TestClient visitor = newClient();
		// and a student id that the teacher does not own
		UUID other = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID foreign = student(other, "Boris", "boris@example.com", "ru");

		// when each lists that student's entries with size 0
		Response teacherResponse = teacherList(teacher, foreign, "size", "0");
		Response adminResponse = teacherList(admin, foreign, "size", "0");
		Response studentResponse = teacherList(student, foreign, "size", "0");
		Response deactivatedResponse = teacherList(deactivated, foreign, "size", "0");
		Response visitorResponse = teacherList(visitor, foreign, "size", "0");

		// then the admin and the student get 403 FORBIDDEN, the deactivated teacher and the client get 401
		assertForbidden(adminResponse);
		assertForbidden(studentResponse);
		assertUnauthenticated(deactivatedResponse);
		assertUnauthenticated(visitorResponse);
		for (Response response : List.of(adminResponse, studentResponse, deactivatedResponse, visitorResponse)) {
			assertFalse(response.statusCode() == 400 || response.statusCode() == 404);
		}
		// and the teacher gets 404 NOT_FOUND (not 400) because the student check comes before the paging check
		assertNotFound(teacherResponse);
		assertEquals(0, countEntries(active));
	}

	@Test
	@DisplayName("[vocabulary/R4-S5] A student removed from the teacher is not found by any teacher endpoint")
	void aStudentRemovedFromTheTeacherIsNotFoundByAnyTeacherEndpoint() {
		// given a student of teacher A with an entry added by A, and a course of A assigned to the student
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		UUID entry = insertEntryAddedBy("TEACHER", student, teacher, course, "apple", "яблоко", "en", "ru");
		TestClient client = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("anna@example.com");
		Map<String, Object> before = jdbc.sql("select * from vocabulary_entries where id = :id")
				.param("id", entry).query().singleRow();

		// and A removes the student
		client.delete("/api/teacher/students/" + student).then().statusCode(204);

		// when A lists the entries, lists the courses, adds an entry with an invalid body, and patches and deletes the entry
		Response list = teacherList(client, student);
		Response courses = teacherCourses(client, student);
		Response add = teacherAdd(client, student, body(course, "   ", "яблоко"));
		Response patch = teacherEdit(client, student, entry, fields("text", "   "));
		Response delete = teacherDelete(client, student, entry);

		// then every response is 404 NOT_FOUND, none is 400
		for (Response response : List.of(list, courses, add, patch, delete)) {
			assertNotFound(response);
		}
		// and the entry is unchanged and is still in the student's own list
		assertEquals(before, jdbc.sql("select * from vocabulary_entries where id = :id")
				.param("id", entry).query().singleRow());
		assertEquals(List.of("apple"), textsOf(listEntries(studentClient)));
	}

	@Test
	@DisplayName("[vocabulary/R4-S6] An entry of a course that is no longer assigned is listed with no course")
	void anEntryOfACourseThatIsNoLongerAssignedIsListedWithNoCourse() {
		// given a student of teacher A with an entry in an assigned course of A, with a lesson and an item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Secret Course Title", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		OpenLesson lesson = openLessonWithItem(teacher, course, student, "Secret Lesson Title", 1);
		insertEntryAddedBy("TEACHER", student, teacher, course, lesson.lessonId(), lesson.itemId(), "apple", "яблоко",
				null, "en", "ru", Instant.now(clock));
		TestClient client = loggedInAs("a@example.com");

		// and A then unassigns the course from the student
		client.delete("/api/teacher/courses/" + course + "/students/" + student).then().statusCode(204);

		// when A lists the entries of the student
		Response response = teacherList(client, student);

		// then the entry is listed with course, lesson and itemId null
		response.then().statusCode(200);
		assertEquals(List.of("apple"), textsOf(response));
		assertNull(itemWithText(response, "apple").get("course"));
		assertNull(itemWithText(response, "apple").get("lesson"));
		assertNull(itemWithText(response, "apple").get("itemId"));
		// and the body contains no title of the course
		assertAbsent(response, "Secret Course Title", "Secret Lesson Title");
	}
}
