package com.teachdash.vocabulary.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.Imports;
import com.teachdash.vocabulary.support.PracticeApiTest;

/** vocabulary R8: the dictionary lists show the learning state. */
class PracticeListStateTest extends PracticeApiTest {

	private static List<Map<String, Object>> items(Response response) {
		response.then().statusCode(200);
		return response.jsonPath().getList("items");
	}

	/** The item's practice, which must be a property of the item, possibly null. */
	@SuppressWarnings("unchecked")
	private static Map<String, Object> practice(Response response, String text) {
		Map<String, Object> item = itemWithText(response, text);
		assertEquals(LIST_ITEM_PROPERTIES, item.keySet());
		return (Map<String, Object>) item.get("practice");
	}

	private static void assertPractice(Response response, String text, int streak, boolean learned, Instant at) {
		Map<String, Object> practice = practice(response, text);
		assertNotNull(practice, text + " has no practice");
		assertEquals(Set.of("streak", "learned", "lastPractisedAt"), practice.keySet());
		assertEquals(streak, practice.get("streak"));
		assertEquals(learned, practice.get("learned"));
		assertEquals(at, Instant.parse((String) practice.get("lastPractisedAt")));
	}

	/** Moves the clock, answers times times, collects the responses and returns the time of the last answer. */
	private Instant answerAt(TestClient client, UUID id, String answer, int times, List<Response> responses) {
		Instant at = null;
		for (int i = 0; i < times; i++) {
			testClock().advance(Duration.ofSeconds(10));
			at = Instant.now(clock);
			responses.add(answer(client, id, "TYPE", answer));
		}
		return at;
	}

	@Test
	@DisplayName("[vocabulary/R8-S1] Both lists show null, then the state after answers")
	void bothListsShowNullThenTheStateAfterAnswers() {
		// given a student of teacher A with four entries of A and one of teacher B
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID student = student(teacherA, "Anna", "anna@example.com", "ru");
		enRu(student, teacherA, "apple", "яблоко");
		UUID pear = enRu(student, teacherA, "pear", "груша");
		UUID plum = enRu(student, teacherA, "plum", "слива");
		UUID fir = ruEn(student, teacherA, "Ёлка", "fir tree");
		UUID fig = enRu(student, teacherB, "fig", "инжир");
		TestClient client = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student and A list, the student answers, and both list again
		Response studentBefore = listEntries(client);
		Response teacherBefore = teacherList(teacher, student);
		List<Response> answers = new ArrayList<>();
		Instant pearAt = answerAt(client, pear, "pear", 2, answers);
		Instant plumAt = answerAt(client, plum, "zzz", 1, answers);
		Instant firAt = answerAt(client, fir, "Ёлка", 3, answers);
		Instant figAt = answerAt(client, fig, "fig", 1, answers);
		Response studentAfter = listEntries(client);
		Response teacherAfter = teacherList(teacher, student);

		// then every answer is 200, and in the first lists every item has the R1 properties and practice null
		answers.forEach(response -> response.then().statusCode(200));
		for (Response response : List.of(studentBefore, teacherBefore)) {
			for (Map<String, Object> item : items(response)) {
				assertEquals(LIST_ITEM_PROPERTIES, item.keySet());
				assertNull(item.get("practice"));
			}
		}
		// and in the second lists practice has the state and the time of the last answer
		for (Response response : List.of(studentAfter, teacherAfter)) {
			assertNull(practice(response, "apple"));
			assertPractice(response, "pear", 2, false, pearAt);
			assertPractice(response, "plum", 0, false, plumAt);
			assertPractice(response, "Ёлка", 3, true, firAt);
		}
		// and the student's fig has (1, false), and A's list has no fig and total 4
		assertPractice(studentAfter, "fig", 1, false, figAt);
		assertEquals(4, teacherAfter.jsonPath().getInt("total"));
		assertTrue(!textsOf(teacherAfter).contains("fig"), textsOf(teacherAfter).toString());
	}

	@Test
	@DisplayName("[vocabulary/R8-S2] An edit keeps the state, and a delete removes it")
	void anEditKeepsTheStateAndADeleteRemovesIt() {
		// given a student of teacher A with three entries of A, each answered right twice
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "ru", "en");
		UUID student = assignedStudent(teacherA, course, "Anna", "anna@example.com", "ru");
		UUID first = enRu(student, teacherA, "apple", "яблоко");
		UUID second = enRu(student, teacherA, "pear", "груша");
		UUID third = enRu(student, teacherA, "plum", "слива");
		Instant practised = Instant.now(clock).minusSeconds(60);
		insertState(first, 2, false, true, practised);
		insertState(second, 2, false, true, practised.plusSeconds(1));
		insertState(third, 2, false, true, practised.plusSeconds(2));
		// and another teacher B with a student, for the user deletions
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID other = student(teacherB, "Ben", "ben@example.com", "ru");
		UUID others = enRu(other, teacherB, "fig", "инжир");
		insertState(others, 1, false, true, practised);
		TestClient client = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		Response studentBefore = listEntries(client);
		Response teacherBefore = teacherList(teacher, student);

		// when the student edits the first, A the second, the third is deleted and added again, and both list
		client.patch(entryPath(first), fields("text", "apple pie", "translation", "пирог")).then().statusCode(200);
		teacherEdit(teacher, student, second, fields("translation", "грушка")).then().statusCode(200);
		client.delete(entryPath(third)).then().statusCode(204);
		add(client, course, "plum", "слива").then().statusCode(201);
		Response studentAfter = listEntries(client);
		Response teacherAfter = teacherList(teacher, student);

		// then the first two have the same practice as before in both lists, and the new third has null
		assertPractice(studentBefore, "apple", 2, false, practised);
		assertPractice(studentBefore, "pear", 2, false, practised.plusSeconds(1));
		assertEquals(practice(studentBefore, "apple"), practice(studentAfter, "apple pie"));
		assertEquals(practice(studentBefore, "pear"), practice(studentAfter, "pear"));
		assertNotNull(practice(teacherBefore, "apple"));
		assertEquals(practice(teacherBefore, "apple"), practice(teacherAfter, "apple pie"));
		assertEquals(practice(teacherBefore, "pear"), practice(teacherAfter, "pear"));
		assertNull(practice(studentAfter, "plum"));
		assertNull(practice(teacherAfter, "plum"));
		assertEquals(List.of(), states(third));

		// when the student's user row and the other student's teacher's user row are deleted
		jdbc.sql("delete from users where id = :id").param("id", student).update();
		jdbc.sql("delete from users where id = :id").param("id", teacherB).update();

		// then neither the entries nor their state is stored
		assertEquals(0, countEntries(student));
		assertEquals(0, countEntries(other));
		assertEquals(0, countRows("vocabulary_practice"));
	}

	/** Every entry of the response: the body itself, or its added list, has exactly the R1 properties. */
	private static void assertEntryOnly(Response response, int status) {
		response.then().statusCode(status);
		List<Map<String, Object>> entries = status == 200 && response.jsonPath().getMap("$").containsKey("added")
				? response.jsonPath().getList("added")
				: List.of(response.jsonPath().getMap("$"));
		assertTrue(!entries.isEmpty(), "no entry in " + response.asString());
		entries.forEach(entry -> assertEquals(ENTRY_PROPERTIES, entry.keySet()));
	}

	@Test
	@DisplayName("[vocabulary/R8-S3] Create, edit and import answers have no practice")
	void createEditAndImportAnswersHaveNoPractice() {
		// given a student of teacher A with an assigned course of A and a practised entry
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "ru", "en");
		UUID student = assignedStudent(teacherA, course, "Anna", "anna@example.com", "ru");
		UUID practised = enRu(student, teacherA, "apple", "яблоко");
		insertState(practised, 2, false, true, Instant.now(clock));
		TestClient client = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student and A each add an entry, edit the practised entry and import a line
		List<Response> created = List.of(
				add(client, course, "pear", "груша"),
				teacherAdd(teacher, student, course, "plum", "слива"));
		List<Response> changed = List.of(
				client.patch(entryPath(practised), fields("translation", "яблочко")),
				teacherEdit(teacher, student, practised, fields("context", "An apple.")),
				Imports.post(client, course, "fig - инжир"),
				Imports.teacherPost(teacher, student, course, "cherry - вишня"));
		Response studentList = listEntries(client);
		Response teacherList = teacherList(teacher, student);

		// then every answer is 201 or 200 and every entry in them has exactly the R1 properties
		created.forEach(response -> assertEntryOnly(response, 201));
		changed.forEach(response -> assertEntryOnly(response, 200));
		// and the practised entry's item in both lists has practice
		assertNotNull(practice(studentList, "apple"));
		assertNotNull(practice(teacherList, "apple"));
	}

	/** Every property of every item but practice, in the order of the list. */
	private static List<Map<String, Object>> withoutPractice(Response response) {
		List<Map<String, Object>> result = new ArrayList<>();
		for (Map<String, Object> item : items(response)) {
			Map<String, Object> copy = new HashMap<>(item);
			copy.remove("practice");
			result.add(copy);
		}
		return result;
	}

	@Test
	@DisplayName("[vocabulary/R8-S4] Practising changes no order, filter or update time of a list")
	void practisingChangesNoOrderFilterOrUpdateTimeOfAList() {
		// given a student of teacher A with entries in two lessons and with no lesson, in the order of R2-S5
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "ru", "en");
		UUID student = assignedStudent(teacherA, course, "Anna", "anna@example.com", "ru");
		UUID l1 = openLessonWithItem(teacherA, course, student, "L1", 1).lessonId();
		UUID l2 = openLessonWithItem(teacherA, course, student, "L2", 2).lessonId();
		Instant base = Instant.now(clock).minusSeconds(1000);
		Map<String, UUID> ids = new LinkedHashMap<>();
		List<String> names = List.of("N0a", "N0b", "L1-a", "N1", "L2-a", "L1-b", "N2", "L2-b");
		for (String name : names) {
			UUID lesson = name.startsWith("L1") ? l1 : name.startsWith("L2") ? l2 : null;
			int order = name.startsWith("N0") ? -100 : names.indexOf(name);
			ids.put(name, insertEntry(student, teacherA, course, lesson, null, name, "t " + name, null, "en", "ru",
					base.plusSeconds(order)));
		}
		TestClient client = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		List<String[]> parameters = List.of(
				new String[0],
				new String[] { "q", "-a" },
				new String[] { "courseId", course.toString() },
				new String[] { "lessonId", l1.toString() });
		List<Response> before = new ArrayList<>();
		for (String[] query : parameters) {
			before.add(listEntries(client, query));
			before.add(teacherList(teacher, student, query));
		}
		Set<String> right = Set.of("L1-a", "N1");
		Set<String> wrong = Set.of("L2-b", "N0a");

		// when the student answers some entries right and others wrong, and lists the same again
		testClock().advance(Duration.ofSeconds(30));
		List<Response> answers = new ArrayList<>();
		right.forEach(name -> answers.add(answer(client, ids.get(name), "TYPE", name)));
		wrong.forEach(name -> answers.add(answer(client, ids.get(name), "TYPE", "zzz")));
		List<Response> after = new ArrayList<>();
		for (String[] query : parameters) {
			after.add(listEntries(client, query));
			after.add(teacherList(teacher, student, query));
		}

		// then every answer is 200 and each list has the same items in the same order with the same total,
		// all but practice unchanged
		answers.forEach(response -> response.then().statusCode(200));
		for (int i = 0; i < before.size(); i++) {
			assertEquals(withoutPractice(before.get(i)), withoutPractice(after.get(i)), "list " + i);
			assertEquals(before.get(i).jsonPath().getInt("total"), after.get(i).jsonPath().getInt("total"));
		}
		// and practice is not null exactly for the answered entries
		for (Response response : after) {
			for (Map<String, Object> item : items(response)) {
				boolean answered = right.contains(item.get("text")) || wrong.contains(item.get("text"));
				assertEquals(LIST_ITEM_PROPERTIES, item.keySet());
				assertEquals(answered, item.get("practice") != null, (String) item.get("text"));
			}
		}
	}
}
