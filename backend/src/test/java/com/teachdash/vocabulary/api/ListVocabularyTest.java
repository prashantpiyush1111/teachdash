package com.teachdash.vocabulary.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.VocabularyApiTest;

/** vocabulary R2: a student lists entries. */
class ListVocabularyTest extends VocabularyApiTest {

	private static List<String> sorted(List<String> texts) {
		return texts.stream().sorted().toList();
	}

	@Test
	@DisplayName("[vocabulary/R2-S1] The list has the exact properties and the total")
	void theListHasTheExactPropertiesAndTheTotal() {
		// given a student with a course entry, a lesson entry with an item, and an entry in Cyrillic ("Ёлка", ru course)
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacher, "English B1", "ru", "en");
		UUID russian = createCourse(teacher, "Russian A2", "en", "ru");
		UUID student = assignedStudent(teacher, english, "Anna", "anna@example.com", "ru");
		assignCourse(russian, student);
		OpenLesson lesson = openLessonWithItem(teacher, english, student, "Fruit", 1);
		Instant now = Instant.now(clock);
		insertEntry(student, teacher, english, null, null, "apple", "яблоко", null, "en", "ru", now.minusSeconds(3));
		insertEntry(student, teacher, english, lesson.lessonId(), lesson.itemId(), "pear", "груша", "A pear.", "en",
				"ru", now.minusSeconds(2));
		insertEntry(student, teacher, russian, null, null, "Ёлка", "fir tree", null, "ru", "en", now.minusSeconds(1));
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists their entries
		Response response = listEntries(client);

		// then the response is 200 with no-store, total 3 and 3 items
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		assertEquals(3, response.jsonPath().getInt("total"));
		assertEquals(3, response.jsonPath().getList("items").size());
		// and each item has exactly the properties of an R1 response and practice, null
		List<Map<String, Object>> items = response.jsonPath().getList("items");
		for (Map<String, Object> item : items) {
			assertEquals(LIST_ITEM_PROPERTIES, item.keySet());
			assertNull(item.get("practice"));
		}
		// and the lesson entry has lesson {id, title} and itemId, the others have lesson null
		Map<String, Object> pear = itemWithText(response, "pear");
		assertEquals(Set.of("id", "title"), ((Map<?, ?>) pear.get("lesson")).keySet());
		assertEquals(lesson.lessonId().toString(), ((Map<?, ?>) pear.get("lesson")).get("id"));
		assertEquals("Fruit", ((Map<?, ?>) pear.get("lesson")).get("title"));
		assertEquals(lesson.itemId().toString(), pear.get("itemId"));
		assertNull(itemWithText(response, "apple").get("lesson"));
		assertNull(itemWithText(response, "Ёлка").get("lesson"));
		// and "Ёлка" is unchanged
		assertEquals("fir tree", itemWithText(response, "Ёлка").get("translation"));
		assertEquals("ru", itemWithText(response, "Ёлка").get("sourceLanguage"));
	}

	@Test
	@DisplayName("[vocabulary/R2-S2] Paging and the search length follow list-paging R1")
	void pagingAndTheSearchLengthFollowListPagingR1() {
		// given a student with 25 entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		Instant now = Instant.now(clock);
		for (int i = 0; i < 25; i++) {
			insertEntry(student, teacher, null, null, null, "word" + i, "слово" + i, null, "en", "ru",
					now.minusSeconds(i));
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists with size 10 and page 0, 1, 2 and 5, with no page and no size
		Response page0 = listEntries(client, "size", "10", "page", "0");
		Response page1 = listEntries(client, "size", "10", "page", "1");
		Response page2 = listEntries(client, "size", "10", "page", "2");
		Response page5 = listEntries(client, "size", "10", "page", "5");
		Response defaults = listEntries(client);
		// and with page -1, size 0, size 101, size 1.5 and page abc
		Response negativePage = listEntries(client, "page", "-1");
		Response zeroSize = listEntries(client, "size", "0");
		Response hugeSize = listEntries(client, "size", "101");
		Response fractionalSize = listEntries(client, "size", "1.5");
		Response textPage = listEntries(client, "page", "abc");
		// and with size 100, and with q of 201 Cyrillic letters and then of 200
		Response size100 = listEntries(client, "size", "100");
		Response longQuery = listEntries(client, "q", "Ж".repeat(201));
		Response maxQuery = listEntries(client, "q", "Ж".repeat(200));

		// then the first four responses are 200 with 10, 10, 5 and 0 items and total 25
		page0.then().statusCode(200);
		assertEquals(10, page0.jsonPath().getList("items").size());
		assertEquals(10, page1.jsonPath().getList("items").size());
		assertEquals(5, page2.jsonPath().getList("items").size());
		assertEquals(0, page5.jsonPath().getList("items").size());
		for (Response page : List.of(page0, page1, page2, page5)) {
			page.then().statusCode(200);
			assertEquals(25, page.jsonPath().getInt("total"));
		}
		// and the 25 items are all different
		Set<String> ids = new HashSet<>();
		for (Response page : List.of(page0, page1, page2)) {
			ids.addAll(page.jsonPath().getList("items.id"));
		}
		assertEquals(25, ids.size());
		// and the list with no parameters has 20 items and total 25
		defaults.then().statusCode(200);
		assertEquals(20, defaults.jsonPath().getList("items").size());
		assertEquals(25, defaults.jsonPath().getInt("total"));
		// and the size 100 list is 200
		size100.then().statusCode(200);
		// and the five bad parameters are 400 VALIDATION_FAILED with the exact errors
		assertValidationFailed(negativePage, error("page", "INVALID_FORMAT"));
		assertValidationFailed(zeroSize, error("size", "INVALID_FORMAT"));
		assertValidationFailed(hugeSize, error("size", "INVALID_FORMAT"));
		assertValidationFailed(fractionalSize, error("size", "INVALID_TYPE"));
		assertValidationFailed(textPage, error("page", "INVALID_TYPE"));
		// and the q of 201 is 400 TOO_LONG, the q of 200 is 200 with empty items and total 0
		assertValidationFailed(longQuery, error("q", "TOO_LONG"));
		maxQuery.then().statusCode(200);
		assertEquals(0, maxQuery.jsonPath().getList("items").size());
		assertEquals(0, maxQuery.jsonPath().getInt("total"));
		// and no body contains "abc" or "Ж"
		for (Response bad : List.of(negativePage, zeroSize, hugeSize, fractionalSize, textPage, longQuery)) {
			assertAbsent(bad, "abc", "Ж");
		}
	}

	@Test
	@DisplayName("[vocabulary/R2-S3] A search is a trimmed substring match on text, translation and context")
	void aSearchIsATrimmedSubstringMatchOnTextTranslationAndContext() {
		// given a student with the entries "apple", "pineapple" with context "A sweet fruit", and "Дом" with a Cyrillic context
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		Instant now = Instant.now(clock);
		insertEntry(student, teacher, null, null, null, "apple", "яблоко", null, "en", "ru", now.minusSeconds(3));
		insertEntry(student, teacher, null, null, null, "pineapple", "ананас", "A sweet fruit", "en", "ru",
				now.minusSeconds(2));
		insertEntry(student, teacher, null, null, null, "Дом", "house", "Мой дом большой", "ru", "en",
				now.minusSeconds(1));
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists with several q values and with none
		Response apple = listEntries(client, "q", "  APPLE  ");
		Response translation = listEntries(client, "q", "ананас");
		Response sweet = listEntries(client, "q", "sweet");
		Response big = listEntries(client, "q", "БОЛЬШОЙ");
		Response spaces = listEntries(client, "q", "   ");
		Response empty = listEntries(client, "q", "");
		Response none = listEntries(client);

		// then the responses have the matching items and totals
		apple.then().statusCode(200);
		assertEquals(List.of("apple", "pineapple"), sorted(textsOf(apple)));
		assertEquals(2, apple.jsonPath().getInt("total"));
		assertEquals(List.of("pineapple"), textsOf(translation));
		assertEquals(List.of("pineapple"), textsOf(sweet));
		assertEquals(List.of("Дом"), textsOf(big));
		for (Response all : List.of(spaces, empty, none)) {
			all.then().statusCode(200);
			assertEquals(3, textsOf(all).size());
			assertEquals(3, all.jsonPath().getInt("total"));
		}
	}

	@Test
	@DisplayName("[vocabulary/R2-S4] Search treats ё and е as equal, and wildcards match themselves")
	void searchTreatsYoAndYeAsEqualAndWildcardsMatchThemselves() {
		// given a student with the entries "Ёлка", "ЕЛЬ", "100% sure", "a_b", "AxB" and "C:\dir"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "en");
		Instant now = Instant.now(clock);
		String[] texts = { "Ёлка", "ЕЛЬ", "100% sure", "a_b", "AxB", "C:\\dir" };
		for (int i = 0; i < texts.length; i++) {
			insertEntry(student, teacher, null, null, null, texts[i], "word", null, "ru", "en",
					now.minusSeconds(texts.length - i));
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists with q "елка", "ЁЛ", "%", "a_b" and "\"
		Response yo = listEntries(client, "q", "елка");
		Response prefix = listEntries(client, "q", "ЁЛ");
		Response percent = listEntries(client, "q", "%");
		Response underscore = listEntries(client, "q", "a_b");
		Response backslash = listEntries(client, "q", "\\");

		// then the responses have the matching items and totals
		yo.then().statusCode(200);
		assertEquals(List.of("Ёлка"), textsOf(yo));
		assertEquals(1, yo.jsonPath().getInt("total"));
		assertEquals(List.of("Ёлка", "ЕЛЬ"), sorted(textsOf(prefix)));
		assertEquals(2, prefix.jsonPath().getInt("total"));
		assertEquals(List.of("100% sure"), textsOf(percent));
		assertEquals(1, percent.jsonPath().getInt("total"));
		assertEquals(List.of("a_b"), textsOf(underscore));
		assertEquals(1, underscore.jsonPath().getInt("total"));
		assertEquals(List.of("C:\\dir"), textsOf(backslash));
		assertEquals(1, backslash.jsonPath().getInt("total"));
	}

	@Test
	@DisplayName("[vocabulary/R2-S5] Lesson groups stay together, lessons by newest entry, then entries with no lesson")
	void lessonGroupsStayTogetherLessonsByNewestEntryThenEntriesWithNoLesson() {
		// given a student with open lessons L1, L2, L3 of an assigned course
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		UUID l1 = openLessonWithItem(teacher, course, student, "L1", 1).lessonId();
		UUID l2 = openLessonWithItem(teacher, course, student, "L2", 2).lessonId();
		UUID l3 = openLessonWithItem(teacher, course, student, "L3", 3).lessonId();
		Instant base = Instant.now(clock);
		// and two no-lesson entries N0a and N0b with the same createdAt older than all of these
		UUID n0a = insertEntry(student, teacher, course, null, null, "N0a", "t", null, "en", "ru",
				base.minusSeconds(100));
		UUID n0b = insertEntry(student, teacher, course, null, null, "N0b", "t", null, "en", "ru",
				base.minusSeconds(100));
		// and the entries, from oldest to newest, L1-a, N1, L2-a, L1-b, N2, L2-b, L3-a
		insertEntry(student, teacher, course, l1, null, "L1-a", "t", null, "en", "ru", base);
		insertEntry(student, teacher, course, null, null, "N1", "t", null, "en", "ru", base.plusSeconds(1));
		insertEntry(student, teacher, course, l2, null, "L2-a", "t", null, "en", "ru", base.plusSeconds(2));
		insertEntry(student, teacher, course, l1, null, "L1-b", "t", null, "en", "ru", base.plusSeconds(3));
		insertEntry(student, teacher, course, null, null, "N2", "t", null, "en", "ru", base.plusSeconds(4));
		insertEntry(student, teacher, course, l2, null, "L2-b", "t", null, "en", "ru", base.plusSeconds(5));
		insertEntry(student, teacher, course, l3, null, "L3-a", "t", null, "en", "ru", base.plusSeconds(6));
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists with size 3, page 0, 1 and 2
		List<Response> pages = new ArrayList<>();
		for (int page = 0; page < 3; page++) {
			pages.add(listEntries(client, "size", "3", "page", String.valueOf(page)));
		}

		// then the items in order are L3-a, L2-b, L2-a, L1-b, L1-a, N2, N1, then N0a and N0b in order of their id
		List<String> actual = new ArrayList<>();
		for (Response page : pages) {
			page.then().statusCode(200);
			assertEquals(3, textsOf(page).size());
			actual.addAll(textsOf(page));
		}
		String firstOfZeroes = n0a.toString().compareTo(n0b.toString()) < 0 ? "N0a" : "N0b";
		String secondOfZeroes = firstOfZeroes.equals("N0a") ? "N0b" : "N0a";
		assertEquals(List.of("L3-a", "L2-b", "L2-a", "L1-b", "L1-a", "N2", "N1", firstOfZeroes, secondOfZeroes),
				actual);
	}

	@Test
	@DisplayName("[vocabulary/R2-S6] A deleted source or a lost assignment gives null and a closed lesson keeps its title")
	void aDeletedSourceOrALostAssignmentGivesNullAndAClosedLessonKeepsItsTitle() {
		// given a student with entries from lesson A (open), lesson B (closed after the entry), lesson C (deleted by the teacher)
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		UUID lessonA = openLessonWithItem(teacher, course, student, "Lesson A", 1).lessonId();
		OpenLesson openB = openLessonWithItem(teacher, course, student, "Lesson B", 2);
		UUID lessonB = openB.lessonId();
		UUID lessonC = openLessonWithItem(teacher, course, student, "Lesson C", 3).lessonId();
		Instant now = Instant.now(clock);
		insertEntry(student, teacher, course, lessonA, null, "entryA", "t", null, "en", "ru", now.minusSeconds(5));
		insertEntry(student, teacher, course, lessonB, openB.itemId(), "entryB", "t", null, "en", "ru",
				now.minusSeconds(4));
		insertEntry(student, teacher, course, lessonC, null, "entryC", "t", null, "en", "ru", now.minusSeconds(3));
		// and a course that is unassigned from the student with an entry in lesson D, whose lesson_id is still set
		UUID other = createCourse(teacher, "Secret Course", "ru", "en");
		assignCourse(other, student);
		OpenLesson lessonWithD = lessonWithItem(teacher, other, "Secret Lesson D", 1);
		UUID lessonD = lessonWithD.lessonId();
		insertEntry(student, teacher, other, lessonD, lessonWithD.itemId(), "entryD", "t", null, "en", "ru",
				now.minusSeconds(2));
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient client = loggedInAs("anna@example.com");
		jdbc.sql("delete from lesson_access where lesson_id = :lesson").param("lesson", lessonB).update();
		teacherClient.delete("/api/teacher/courses/" + course + "/lessons/" + lessonC).then().statusCode(204);
		jdbc.sql("delete from course_assignments where course_id = :course and student_id = :student")
				.param("course", other).param("student", student).update();

		// when the student lists their entries, and again after the course is assigned again
		Response first = listEntries(client);
		assignCourse(other, student);
		Response second = listEntries(client);

		// then A and B have lesson {id, title}, C has lesson null and course set
		first.then().statusCode(200);
		assertEquals("Lesson A", ((Map<?, ?>) itemWithText(first, "entryA").get("lesson")).get("title"));
		assertEquals(lessonA.toString(), ((Map<?, ?>) itemWithText(first, "entryA").get("lesson")).get("id"));
		assertEquals("Lesson B", ((Map<?, ?>) itemWithText(first, "entryB").get("lesson")).get("title"));
		assertEquals(lessonB.toString(), ((Map<?, ?>) itemWithText(first, "entryB").get("lesson")).get("id"));
		assertEquals(openB.itemId().toString(), itemWithText(first, "entryB").get("itemId"));
		assertNull(itemWithText(first, "entryC").get("lesson"));
		assertEquals(course.toString(), ((Map<?, ?>) itemWithText(first, "entryC").get("course")).get("id"));
		// and the unassigned course's entry has course null and lesson null, in the no-lesson group
		assertNull(itemWithText(first, "entryD").get("course"));
		assertNull(itemWithText(first, "entryD").get("lesson"));
		assertNull(itemWithText(first, "entryD").get("itemId"));
		assertEquals(List.of("entryB", "entryA", "entryD", "entryC"), textsOf(first));
		// and no body contains the title of the unassigned course or of lesson D
		assertAbsent(first, "Secret Course", "Secret Lesson D");
		// and the second list shows course and lesson of D again
		Map<String, Object> again = itemWithText(second, "entryD");
		assertEquals(other.toString(), ((Map<?, ?>) again.get("course")).get("id"));
		assertEquals(lessonD.toString(), ((Map<?, ?>) again.get("lesson")).get("id"));
		assertEquals(lessonWithD.itemId().toString(), again.get("itemId"));
	}

	@Test
	@DisplayName("[vocabulary/R2-S7] Filters match the stored ids and another student's entries are never returned")
	void filtersMatchTheStoredIdsAndAnotherStudentsEntriesAreNeverReturned() {
		// given students X and Y of teacher A with entries in course P (X: two in lesson L, one with no lesson) and in course Q
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID p = createCourse(teacherA, "English B1", "ru", "en");
		UUID q = createCourse(teacherA, "English B2", "ru", "en");
		UUID notAssigned = createCourse(teacherA, "English C1", "ru", "en");
		UUID x = assignedStudent(teacherA, p, "Xenia", "x@example.com", "ru");
		assignCourse(q, x);
		UUID y = assignedStudent(teacherA, p, "Yan", "y@example.com", "ru");
		assignCourse(q, y);
		UUID lesson = openLessonWithItem(teacherA, p, x, "Lesson L", 1).lessonId();
		Instant now = Instant.now(clock);
		insertEntry(x, teacherA, p, lesson, null, "alpha", "t", null, "en", "ru", now.minusSeconds(4));
		insertEntry(x, teacherA, p, lesson, null, "beta", "t", null, "en", "ru", now.minusSeconds(3));
		insertEntry(x, teacherA, p, null, null, "gamma", "t", null, "en", "ru", now.minusSeconds(2));
		insertEntry(x, teacherA, q, null, null, "delta", "t", null, "en", "ru", now.minusSeconds(1));
		insertEntry(y, teacherA, p, null, null, "yankee", "t", null, "en", "ru", now);
		insertEntry(y, teacherA, q, null, null, "yoke", "t", null, "en", "ru", now);
		// and a student Z of teacher B with entries in a course of teacher B
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "English B1", "ru", "en");
		UUID z = assignedStudent(teacherB, courseB, "Zoya", "z@example.com", "ru");
		insertEntry(z, teacherB, courseB, null, null, "zulu", "t", null, "en", "ru", now);
		TestClient xClient = loggedInAs("x@example.com");

		// when X lists with courseId P, with lessonId L, with both and q of one of L's words
		Response byCourse = listEntries(xClient, "courseId", p.toString());
		Response byLesson = listEntries(xClient, "lessonId", lesson.toString());
		Response byBoth = listEntries(xClient, "courseId", p.toString(), "lessonId", lesson.toString(), "q", "alpha");
		// and with a courseId of a course not assigned to X, with the course of teacher B, with q of one of Z's words
		Response notAssignedCourse = listEntries(xClient, "courseId", notAssigned.toString());
		Response foreignCourse = listEntries(xClient, "courseId", courseB.toString());
		Response foreignWord = listEntries(xClient, "q", "zulu");
		// and with courseId "abc", and with no filter, and Y and Z list with no filter
		Response malformed = listEntries(xClient, "courseId", "abc");
		Response unfiltered = listEntries(xClient);
		Response yList = listEntries(loggedInAs("y@example.com"));
		Response zList = listEntries(loggedInAs("z@example.com"));

		// then the first three responses are 200 with X's own matching entries and the matching total
		byCourse.then().statusCode(200);
		assertEquals(List.of("alpha", "beta", "gamma"), sorted(textsOf(byCourse)));
		assertEquals(3, byCourse.jsonPath().getInt("total"));
		assertEquals(List.of("alpha", "beta"), sorted(textsOf(byLesson)));
		assertEquals(2, byLesson.jsonPath().getInt("total"));
		assertEquals(List.of("alpha"), textsOf(byBoth));
		assertEquals(1, byBoth.jsonPath().getInt("total"));
		// and the next three are 200 with empty items and total 0
		for (Response empty : List.of(notAssignedCourse, foreignCourse, foreignWord)) {
			empty.then().statusCode(200);
			assertEquals(0, empty.jsonPath().getList("items").size());
			assertEquals(0, empty.jsonPath().getInt("total"));
		}
		// and the courseId "abc" is 400 VALIDATION_FAILED with INVALID_TYPE on courseId
		assertValidationFailed(malformed, error("courseId", "INVALID_TYPE"));
		// and each unfiltered list holds only that student's entries with that student's total
		assertEquals(List.of("alpha", "beta", "delta", "gamma"), sorted(textsOf(unfiltered)));
		assertEquals(4, unfiltered.jsonPath().getInt("total"));
		assertEquals(List.of("yankee", "yoke"), sorted(textsOf(yList)));
		assertEquals(2, yList.jsonPath().getInt("total"));
		assertEquals(List.of("zulu"), textsOf(zList));
		assertEquals(1, zList.jsonPath().getInt("total"));
	}

	@Test
	@DisplayName("[vocabulary/R2-S8] Only students with an active session list entries, before any 400")
	void onlyStudentsWithAnActiveSessionListEntriesBeforeAny400() {
		// given a logged-in teacher, a logged-in admin, a deactivated student with an old session and a client with no session
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		TestClient deactivated = loggedInAs("anna@example.com");
		setInactive(student);
		TestClient visitor = newClient();

		// when each lists with size 0
		Response teacherResponse = listEntries(teacherClient, "size", "0");
		Response adminResponse = listEntries(admin, "size", "0");
		Response deactivatedResponse = listEntries(deactivated, "size", "0");
		Response visitorResponse = listEntries(visitor, "size", "0");

		// then the teacher and the admin get 403 FORBIDDEN, the others get 401 UNAUTHENTICATED, and none gets 400
		assertForbidden(teacherResponse);
		assertForbidden(adminResponse);
		assertUnauthenticated(deactivatedResponse);
		assertUnauthenticated(visitorResponse);
		for (Response response : List.of(teacherResponse, adminResponse, deactivatedResponse, visitorResponse)) {
			assertFalse(response.statusCode() == 400);
		}
	}
}
