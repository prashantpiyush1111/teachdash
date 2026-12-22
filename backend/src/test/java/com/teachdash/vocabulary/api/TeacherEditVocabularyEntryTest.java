package com.teachdash.vocabulary.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** vocabulary R5: a teacher edits and deletes entries of an own student, and the student's side is unchanged. */
class TeacherEditVocabularyEntryTest extends TeacherVocabularyApiTest {

	private static Response edited(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		assertEquals(ENTRY_PROPERTIES, response.jsonPath().getMap("$").keySet());
		return response;
	}

	private static Instant instant(Response response, String property) {
		return Instant.parse(response.jsonPath().getString(property));
	}

	private UUID teacherOf(UUID entry) {
		return jdbc.sql("select teacher_id from vocabulary_entries where id = :id").param("id", entry)
				.query(UUID.class).single();
	}

	private static List<String> sorted(List<String> texts) {
		return texts.stream().sorted().toList();
	}

	@Test
	@DisplayName("[vocabulary/R5-S8] A teacher edits and deletes the student's entries and their own")
	void aTeacherEditsAndDeletesTheStudentsEntriesAndTheirOwn() {
		// given a student of teacher A with "apple" added by the student and "Ёлка" added by A
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacher, "English B1", "ru", "en");
		UUID other = createCourse(teacher, "English B2", "ru", "en");
		UUID student = assignedStudent(teacher, english, "Anna", "anna@example.com", "ru");
		assignCourse(other, student);
		Instant now = Instant.now(clock);
		UUID apple = insertEntryAddedBy("STUDENT", student, teacher, english, null, null, "apple", "яблоко",
				"An apple a day.", "en", "ru", now);
		UUID yolka = insertEntryAddedBy("TEACHER", student, teacher, null, null, null, "Ёлка", "fir tree", null,
				"ru", "en", now);
		TestClient client = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("anna@example.com");

		// when A patches the first with translation only
		testClock().advance(Duration.ofMinutes(1));
		Response translationOnly = teacherEdit(client, student, apple, fields("translation", "яблочко"));
		// and then with context "  " and text "Pear"
		testClock().advance(Duration.ofMinutes(1));
		Response blankContext = teacherEdit(client, student, apple, fields("context", "  ", "text", "Pear"));
		// and then with {}, and with only foo 1 and the courseId of another course
		testClock().advance(Duration.ofMinutes(1));
		Response empty = teacherEdit(client, student, apple, fields());
		Response unknown = teacherEdit(client, student, apple, fields("foo", 1, "courseId", other.toString()));
		UUID appleTeacher = teacherOf(apple);
		// and patches the second with Cyrillic texts
		testClock().advance(Duration.ofMinutes(1));
		Response cyrillic = teacherEdit(client, student, yolka,
				fields("text", "Ёж", "translation", "hedgehog", "context", "Мой ёж"));
		// and deletes "Pear", lists, deletes it again and patches it
		Response deleted = teacherDelete(client, student, apple);
		Response listed = teacherList(client, student);
		Response deletedAgain = teacherDelete(client, student, apple);
		Response patchedAfter = teacherEdit(client, student, apple, fields("text", "Pear"));
		Response studentList = listEntries(studentClient);

		// then every patch is 200 with no-store and the entry
		edited(translationOnly);
		edited(blankContext);
		edited(empty);
		edited(unknown);
		edited(cyrillic);
		// and the first changes only translation and moves updatedAt
		assertEquals("apple", translationOnly.jsonPath().getString("text"));
		assertEquals("яблочко", translationOnly.jsonPath().getString("translation"));
		assertEquals("An apple a day.", translationOnly.jsonPath().getString("context"));
		assertTrue(instant(translationOnly, "updatedAt").isAfter(instant(translationOnly, "createdAt")));
		// and the second clears the context and sets the text
		assertEquals("Pear", blankContext.jsonPath().getString("text"));
		assertNull(blankContext.jsonPath().get("context"));
		assertEquals("яблочко", blankContext.jsonPath().getString("translation"));
		assertTrue(instant(blankContext, "updatedAt").isAfter(instant(translationOnly, "updatedAt")));
		// and the {} and unknown-property patches change nothing, the course stays
		assertEquals(blankContext.jsonPath().getMap("$"), empty.jsonPath().getMap("$"));
		assertEquals(blankContext.jsonPath().getMap("$"), unknown.jsonPath().getMap("$"));
		assertEquals(english.toString(), unknown.jsonPath().getString("course.id"));
		// and the Cyrillic texts are as sent
		assertEquals("Ёж", cyrillic.jsonPath().getString("text"));
		assertEquals("hedgehog", cyrillic.jsonPath().getString("translation"));
		assertEquals("Мой ёж", cyrillic.jsonPath().getString("context"));
		assertTrue(instant(cyrillic, "updatedAt").isAfter(instant(cyrillic, "createdAt")));
		// and addedBy, teacher_id and createdAt are unchanged
		assertEquals("STUDENT", translationOnly.jsonPath().getString("addedBy"));
		assertEquals("STUDENT", blankContext.jsonPath().getString("addedBy"));
		assertEquals("TEACHER", cyrillic.jsonPath().getString("addedBy"));
		assertEquals(instant(translationOnly, "createdAt"), instant(blankContext, "createdAt"));
		assertEquals(teacher, appleTeacher);
		assertEquals(teacher, teacherOf(yolka));
		// and the first delete is 204 with no-store, the list holds "Ёж" only with total 1
		deleted.then().statusCode(204).header("Cache-Control", containsString("no-store"));
		listed.then().statusCode(200);
		assertEquals(List.of("Ёж"), textsOf(listed));
		assertEquals(1, listed.jsonPath().getInt("total"));
		// and the second delete and the patch are 404
		assertNotFound(deletedAgain);
		assertNotFound(patchedAfter);
		// and the student's own list shows the same changes
		assertEquals(List.of("Ёж"), textsOf(studentList));
		assertEquals("hedgehog", itemWithText(studentList, "Ёж").get("translation"));
		assertEquals("Мой ёж", itemWithText(studentList, "Ёж").get("context"));
	}

	@Test
	@DisplayName("[vocabulary/R5-S9] An entry of another teacher or student, an unknown or malformed id is not found")
	void anEntryOfAnotherTeacherOrStudentAnUnknownOrMalformedIdIsNotFound() {
		// given teachers A and B, student X of A with E1 (teacher A) and E2 (teacher B), Z of B with E3, Y of A with E4
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID x = student(teacherA, "Xenia", "x@example.com", "ru");
		UUID y = student(teacherA, "Yan", "y@example.com", "ru");
		UUID z = student(teacherB, "Zoya", "z@example.com", "ru");
		UUID e1 = insertEntry(x, teacherA, "xray", "t1", "en", "ru");
		UUID e2 = insertEntry(x, teacherB, "bravo", "t2", "en", "ru");
		UUID e3 = insertEntry(z, teacherB, "zulu", "t3", "en", "ru");
		UUID e4 = insertEntry(y, teacherA, "yankee", "t4", "en", "ru");
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		Map<String, Object> valid = fields("text", "New", "translation", "Neu");

		// when A patches and deletes E2 and E4 for X, E3 for X, E1 for Y, E3 for Z, an unknown id and "abc"
		List<Response> responses = new ArrayList<>();
		List<List<Object>> pairs = List.of(
				List.of(x, e2), List.of(x, e4), List.of(x, e3), List.of(y, e1), List.of(z, e3),
				List.of(x, UUID.randomUUID()), List.of(x, "abc"));
		for (List<Object> pair : pairs) {
			responses.add(teacherEdit(clientA, pair.get(0), pair.get(1), valid));
			responses.add(teacherDelete(clientA, pair.get(0), pair.get(1)));
		}
		// and once E2 with an invalid body, and B patches and deletes E1 and E2 for X
		responses.add(teacherEdit(clientA, x, e2, fields("text", "   ")));
		for (UUID id : List.of(e1, e2)) {
			responses.add(teacherEdit(clientB, x, id, valid));
			responses.add(teacherDelete(clientB, x, id));
		}

		// then every response is 404 with no-store, none is 400, and no body names an entry text
		for (Response response : responses) {
			assertNotFoundWithout(response, "xray", "bravo", "zulu", "yankee", "New", "Neu");
		}
		// and E1 to E4 are unchanged and still listed for their owners
		assertEquals(List.of("bravo", "xray"), sorted(storedTexts(x)));
		assertEquals(List.of("zulu"), storedTexts(z));
		assertEquals(List.of("yankee"), storedTexts(y));
		assertEquals(List.of("bravo", "xray"), sorted(textsOf(listEntries(loggedInAs("x@example.com")))));
		assertEquals(List.of("yankee"), textsOf(listEntries(loggedInAs("y@example.com"))));
		assertEquals(List.of("zulu"), textsOf(listEntries(loggedInAs("z@example.com"))));
		assertEquals(List.of("xray"), textsOf(teacherList(clientA, x)));
		// and a PATCH of E1 with no body and one with the body null are 400 for E1 and an unknown id alike
		String unknownId = UUID.randomUUID().toString();
		Response noBodyE1 = clientA.patch(teacherEntryPath(x, e1));
		Response noBodyUnknown = clientA.patch(teacherEntryPath(x, unknownId));
		Response nullBodyE1 = clientA.patch(teacherEntryPath(x, e1), "null");
		Response nullBodyUnknown = clientA.patch(teacherEntryPath(x, unknownId), "null");
		for (Response response : List.of(noBodyE1, noBodyUnknown, nullBodyE1, nullBodyUnknown)) {
			response.then().statusCode(400);
			assertEquals("VALIDATION_FAILED", response.jsonPath().getString("code"));
		}
		assertEquals(withoutInstance(noBodyE1), withoutInstance(noBodyUnknown));
		assertEquals(withoutInstance(nullBodyE1), withoutInstance(nullBodyUnknown));
		// and the same two PATCHes for a student of B are 404
		assertNotFound(clientA.patch(teacherEntryPath(z, e3)));
		assertNotFound(clientA.patch(teacherEntryPath(z, e3), "null"));
		// and a PATCH for a student of B with malformed JSON or a text that is the number 5 is 404
		assertNotFound(clientA.patch(teacherEntryPath(z, e3), "{\"text\": "));
		assertNotFound(clientA.patch(teacherEntryPath(z, e3), fields("text", 5)));
		// and a PATCH of an unknown entry of an own student with a text that is the number 5 is 404, not 400
		assertNotFound(clientA.patch(teacherEntryPath(x, unknownId), fields("text", 5)));
		assertEquals("t1", jdbc.sql("select translation from vocabulary_entries where id = :id").param("id", e1)
				.query(String.class).single());
	}

	@Test
	@DisplayName("[vocabulary/R5-S10] A bad edit changes nothing, and an edit cannot make a duplicate")
	void aBadEditChangesNothingAndAnEditCannotMakeADuplicate() {
		// given a student of teacher A with "Ёлка" (student) and "Дом" (A) in the pair ru to en
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "en");
		UUID yolka = insertEntryAddedBy("STUDENT", student, teacher, null, "Ёлка", "fir tree", "ru", "en");
		UUID dom = insertEntryAddedBy("TEACHER", student, teacher, null, "Дом", "house", "ru", "en");
		TestClient client = loggedInAs("a@example.com");
		String longText = "t".repeat(201);
		String longContext = "c".repeat(1001);
		String nulTranslation = "a" + NUL + "b";

		// when A patches "Дом" with a blank text, a blank translation, a text of 201, a context of 1001, text 5, NUL
		Response blankText = teacherEdit(client, student, dom, fields("text", "   "));
		Response blankTranslation = teacherEdit(client, student, dom, fields("translation", "  "));
		Response tooLongText = teacherEdit(client, student, dom, fields("text", longText));
		Response tooLongContext = teacherEdit(client, student, dom, fields("context", longContext));
		Response numberText = teacherEdit(client, student, dom, fields("text", 5));
		Response nul = teacherEdit(client, student, dom, fields("translation", nulTranslation));
		// and with text "елка", then patches "Ёлка" with text "ЁЛКА"
		Response duplicate = teacherEdit(client, student, dom, fields("text", "елка"));
		Response upper = teacherEdit(client, student, yolka, fields("text", "ЁЛКА"));

		// then the first six responses are 400 VALIDATION_FAILED with the exact errors in that order
		assertValidationFailed(blankText, error("text", "REQUIRED"));
		assertValidationFailed(blankTranslation, error("translation", "REQUIRED"));
		assertValidationFailed(tooLongText, error("text", "TOO_LONG"));
		assertValidationFailed(tooLongContext, error("context", "TOO_LONG"));
		assertValidationFailed(numberText, error("text", "INVALID_TYPE"));
		assertValidationFailed(nul, error("translation", "INVALID_FORMAT"));
		// and no body contains the rejected values
		assertAbsent(tooLongText, longText);
		assertAbsent(tooLongContext, longContext);
		assertAbsent(nul, nulTranslation);
		// and "елка" is 409 DUPLICATE_ENTRY with no errors, and "Дом" is unchanged
		assertConflict(duplicate, "DUPLICATE_ENTRY");
		Map<String, Object> row = jdbc.sql("select text, translation, context, created_at, updated_at "
				+ "from vocabulary_entries where id = :id").param("id", dom).query().singleRow();
		assertEquals("Дом", row.get("text"));
		assertEquals("house", row.get("translation"));
		assertNull(row.get("context"));
		assertEquals(row.get("created_at"), row.get("updated_at"));
		// and the last patch is 200
		edited(upper);
		assertEquals("ЁЛКА", upper.jsonPath().getString("text"));
	}

	@Test
	@DisplayName("[vocabulary/R5-S12] The student works with a teacher-added entry through the student endpoints")
	void theStudentWorksWithATeacherAddedEntryThroughTheStudentEndpoints() {
		// given a student of teacher A with the entry "pear" added by A in an assigned course
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		UUID student = assignedStudent(teacher, course, "Anna", "anna@example.com", "ru");
		UUID pear = insertEntryAddedBy("TEACHER", student, teacher, course, "pear", "груша", "en", "ru");
		TestClient studentClient = loggedInAs("anna@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when the student lists their entries, patches the entry and deletes it, and A then lists
		Response studentList = listEntries(studentClient);
		Response patch = studentClient.patch(entryPath(pear), fields("translation", "груша садовая"));
		Response delete = studentClient.delete(entryPath(pear));
		Response teacherList = teacherList(client, student);

		// then the list shows the entry with addedBy TEACHER
		studentList.then().statusCode(200);
		assertEquals("TEACHER", itemWithText(studentList, "pear").get("addedBy"));
		// and the patch is 200 with addedBy TEACHER still and the new translation
		edited(patch);
		assertEquals("TEACHER", patch.jsonPath().getString("addedBy"));
		assertEquals("груша садовая", patch.jsonPath().getString("translation"));
		// and the delete is 204, and A's list is empty with total 0
		delete.then().statusCode(204);
		teacherList.then().statusCode(200);
		assertEquals(0, teacherList.jsonPath().getList("items").size());
		assertEquals(0, teacherList.jsonPath().getInt("total"));
	}
}
