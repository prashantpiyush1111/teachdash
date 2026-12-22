package com.teachdash.items.api;

import static com.teachdash.items.support.WordlistPayloads.EMOJI;
import static com.teachdash.items.support.WordlistPayloads.json;
import static com.teachdash.items.support.WordlistPayloads.list;
import static com.teachdash.items.support.WordlistPayloads.payload;
import static com.teachdash.items.support.WordlistPayloads.row;
import static com.teachdash.items.support.WordlistPayloads.rows;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-wordlist R1. */
class WordlistItemTest extends ItemApiTest {

	private static Map<String, Object> wordlist(Object payload) {
		return body("wordlist", payload);
	}

	private static Map<String, Object> edit(Object version, Object payload) {
		Map<String, Object> request = new HashMap<>();
		request.put("version", version);
		request.put("payload", payload);
		return request;
	}

	private static Set<String> keys(Response response) {
		return response.<Map<String, Object>>path("payload").keySet();
	}

	private static Map<String, Object> withLanguage(Object language, boolean present) {
		Map<String, Object> payload = new HashMap<>();
		if (present) {
			payload.put("translationLanguage", language);
		}
		payload.put("words", list(row("apple", "яблоко")));
		return payload;
	}

	@Test
	@DisplayName("[item-wordlist/R1-S1] Add an English wordlist item, it is stored and listed exactly")
	void addAnEnglishWordlistItem() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type wordlist and then lists the items of the part
		var sent = payload("ru", row("apple", "яблоко"), row("to give up", "сдаваться"));
		var response = setup.client().post(setup.items(), wordlist(sent));
		var listed = setup.client().get(setup.items());

		// then the add response is 201 with the type wordlist, position 1, version 1 and the sent payload
		response.then().statusCode(201)
				.body("type", equalTo("wordlist"))
				.body("position", equalTo(1))
				.body("version", equalTo(1))
				.body("payload", equalTo(sent));
		assertEquals(Set.of("translationLanguage", "words"), keys(response));
		// and the stored payload and the listed payload equal the sent one
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
		listed.then().statusCode(200).body("[0].payload", equalTo(sent));
	}

	@Test
	@DisplayName("[item-wordlist/R1-S2] Add a Russian wordlist item in a course with no target language, Cyrillic is kept exactly")
	void addARussianWordlistItem() {
		// given a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target language) with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи", 1);
		UUID part = createPart(teacher, lesson, "Разминка", 1);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A adds an item of the type wordlist with Cyrillic words and a repeated word
		var sent = payload("en", row("Ёлка", "fir tree"), row("елка", "Christmas tree"), row("Ёлка", "spruce"));
		var response = client.post(items(course, lesson, part), wordlist(sent));

		// then the response is 201 with the payload equal to the sent one, all three rows in order
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertEquals(3, response.<List<Object>>path("payload.words").size());
		// and the stored payload equals the response
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-wordlist/R1-S3] The values are stored raw, with no trim, case change or normalisation, and any listed language is accepted")
	void theValuesAreStoredRaw() {
		// given a logged-in teacher A with a part of the course "English B1" (instruction "en", target "en")
		var setup = teacherWithPart();

		// when teacher A adds three items of the type wordlist, the last in the language of the course's target
		var first = payload("uk", row("  Spaced   Word ", "<b>x</b> $x^2$"));
		var second = payload("de", row("Apple", "Apfel"));
		var third = payload("en", row("same", "same"));
		var responses = List.of(
				setup.client().post(setup.items(), wordlist(first)),
				setup.client().post(setup.items(), wordlist(second)),
				setup.client().post(setup.items(), wordlist(third)));

		// then all three responses are 201, in the positions 1, 2 and 3, each payload exactly as sent
		List<Map<String, Object>> sent = List.of(first, second, third);
		for (int i = 0; i < 3; i++) {
			responses.get(i).then().statusCode(201)
					.body("position", equalTo(i + 1))
					.body("payload", equalTo(sent.get(i)));
			// and the stored payloads equal the responses
			assertStoredPayload(UUID.fromString(responses.get(i).path("id")), json(sent.get(i)));
		}
	}

	@Test
	@DisplayName("[item-wordlist/R1-S4] Edit a wordlist item: the payload is replaced, and a bad edit changes nothing")
	void editReplacesThePayloadAndABadEditChangesNothing() {
		// given a logged-in teacher A with an item of the type wordlist with version 1
		var setup = teacherWithPart();
		var original = payload("ru", row("cat", "кот"), row("dog", "собака"));
		UUID item = createItem(setup.teacher(), setup.part(), "wordlist", json(original), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a new payload, and then with version 2 and two bad payloads
		var replaced = payload("en", row("дом", "house"));
		var first = setup.client().patch(path, edit(1, replaced));
		var language = setup.client().patch(path,
				editBody(2, json(payload("xx", row("a", "b")))));
		var unknownBody = payload("ru", row("a", "b"));
		unknownBody.put("answer", "x");
		var unknown = setup.client().patch(path, editBody(2, json(unknownBody)));

		// then the first response is 200 with the new payload, version 2 and the same position
		first.then().statusCode(200)
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		assertEquals(Set.of("translationLanguage", "words"), keys(first));
		// and the second is 400 with payload.translationLanguage INVALID_FORMAT
		expectValidation(language, error("payload.translationLanguage", "INVALID_FORMAT"));
		// and the third is 400 with payload UNKNOWN_FIELD
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		// and the item keeps the first edit's payload and version 2
		assertStoredPayload(item, json(replaced));
		assertEquals(2, readItem(item).version());
	}

	@Test
	@DisplayName("[item-wordlist/R1-S5] A wordlist item is moved, deleted and copied with its lesson by the existing endpoints")
	void aWordlistItemIsMovedCopiedAndDeleted() {
		// given a logged-in teacher A with a lesson with a part holding a theory item and a wordlist item
		var setup = teacherWithPart();
		var sent = payload("ru", row("apple", "яблоко"), row("груша", "pear"));
		createItem(setup.teacher(), setup.part(), "theory", "{\"text\":\"Rule\"}", 1);
		UUID wordlistItem = createItem(setup.teacher(), setup.part(), "wordlist", json(sent), 2);
		String itemPath = item(setup.course(), setup.lesson(), setup.part(), wordlistItem);

		// when teacher A moves the wordlist item to position 1, copies the lesson, and deletes the wordlist item of the original
		var move = setup.client().patch(itemPath + "/position", Map.of("position", 1));
		var listed = setup.client().get(setup.items());
		var copy = setup.client().post("/api/teacher/courses/" + setup.course() + "/lessons/copy",
				Map.of("sourceLessonId", setup.lesson().toString()));
		var delete = setup.client().delete(itemPath);

		// then the move is 200 and the listed positions are wordlist 1, theory 2
		move.then().statusCode(200);
		assertEquals(List.of("wordlist", "theory"), listed.<List<String>>path("type"));
		// and the copy is 201 and its wordlist item has a payload equal to the original's
		copy.then().statusCode(201);
		UUID copyLesson = UUID.fromString(copy.path("id"));
		assertEquals(List.of("wordlist", "theory"), typesOfLesson(copyLesson));
		assertStoredPayload(itemOfLesson(copyLesson, "wordlist"), json(sent));
		// and the delete is 204, the original part has only the theory item and the copy still holds its wordlist item
		assertEquals(204, delete.statusCode());
		assertEquals(List.of("theory"), typesOfLesson(setup.lesson()));
		assertEquals(List.of("wordlist", "theory"), typesOfLesson(copyLesson));
	}

	private List<String> typesOfLesson(UUID lessonId) {
		return jdbc.sql("""
				select i.type from items i join parts p on p.id = i.part_id
				where p.lesson_id = :lesson order by i.position
				""")
				.param("lesson", lessonId)
				.query(String.class)
				.list();
	}

	private UUID itemOfLesson(UUID lessonId, String type) {
		return jdbc.sql("""
				select i.id from items i join parts p on p.id = i.part_id
				where p.lesson_id = :lesson and i.type = :type
				""")
				.param("lesson", lessonId)
				.param("type", type)
				.query(UUID.class)
				.single();
	}

	@Test
	@DisplayName("[item-wordlist/R1-S6] Another teacher cannot add, edit or read a wordlist item")
	void anotherTeacherCannotAddEditOrRead() {
		// given a logged-in teacher B, and teacher A with a part and a wordlist item in it
		var setup = teacherWithPart();
		var original = payload("ru", row("Secret-word-1", "Secret-tr-1"));
		UUID item = createItem(setup.teacher(), setup.part(), "wordlist", json(original), 1);
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");

		// when teacher B adds a wordlist item to A's part, edits A's item with a valid payload and lists A's part
		var add = teacherB.post(setup.items(), wordlist(payload("ru", row("b", "б"))));
		var editResponse = teacherB.patch(item(setup.course(), setup.lesson(), setup.part(), item),
				edit(1, payload("ru", row("b", "б"))));
		var list = teacherB.get(setup.items());

		// then all three responses are 404 NOT_FOUND with no errors property and no word of A's item
		for (Response response : List.of(add, editResponse, list)) {
			expectNotFound(response);
			response.then().body(not(containsString("Secret-word-1"))).body(not(containsString("Secret-tr-1")));
		}
		// and A's part still has exactly the one item with its payload and version unchanged
		assertEquals(1, countItems(setup.part()));
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}

	@Test
	@DisplayName("[item-wordlist/R1-S7] A missing, null, blank or unknown translation language is rejected")
	void aBadTranslationLanguageIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type wordlist with one valid word and eight bad translation languages
		List<Response> required = new ArrayList<>();
		required.add(setup.client().post(setup.items(), wordlist(withLanguage(null, false))));
		required.add(setup.client().post(setup.items(), wordlist(withLanguage(null, true))));
		required.add(setup.client().post(setup.items(), wordlist(withLanguage("", true))));
		required.add(setup.client().post(setup.items(), wordlist(withLanguage("   ", true))));
		List<Response> invalid = new ArrayList<>();
		for (String language : List.of("xx", "EN", "eng", "ёё")) {
			invalid.add(setup.client().post(setup.items(), wordlist(withLanguage(language, true))));
		}

		// then the first four responses are 400 REQUIRED on payload.translationLanguage
		for (Response response : required) {
			expectValidation(response, error("payload.translationLanguage", "REQUIRED"));
			response.then().body(not(containsString("rejectedValue")));
		}
		// and the last four are 400 INVALID_FORMAT on payload.translationLanguage
		for (Response response : invalid) {
			expectValidation(response, error("payload.translationLanguage", "INVALID_FORMAT"));
			response.then().body(not(containsString("rejectedValue")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-wordlist/R1-S8] The word list has 1 to 50 rows, at the limit it is accepted in both languages")
	void theWordListHasOneToFiftyRows() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the words missing, null and [], then 51 rows, then 50 English rows and 50 Russian rows
		Map<String, Object> missing = new HashMap<>();
		missing.put("translationLanguage", "ru");
		var responseMissing = setup.client().post(setup.items(), wordlist(missing));
		var responseNull = setup.client().post(setup.items(), wordlist(payload("ru", (List<?>) null)));
		var responseEmpty = setup.client().post(setup.items(), wordlist(payload("ru", list())));
		var tooMany = setup.client().post(setup.items(), wordlist(payload("ru", rows(51, false))));
		var english = payload("ru", rows(50, false));
		var russian = payload("en", rows(50, true));
		var englishResponse = setup.client().post(setup.items(), wordlist(english));
		var russianResponse = setup.client().post(setup.items(), wordlist(russian));

		// then the first three responses are 400 REQUIRED on payload.words
		for (Response response : List.of(responseMissing, responseNull, responseEmpty)) {
			expectValidation(response, error("payload.words", "REQUIRED"));
		}
		// and the fourth is 400 TOO_LONG on payload.words
		expectValidation(tooMany, error("payload.words", "TOO_LONG"));
		// and the last two are 201 with the rows exactly as sent and in order
		englishResponse.then().statusCode(201).body("payload", equalTo(english));
		russianResponse.then().statusCode(201).body("payload", equalTo(russian));
		// and the part has exactly the last two items
		assertEquals(2, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-wordlist/R1-S9] A word or translation is required, not blank, and within its length")
	void aWordOrTranslationIsRequiredNotBlankAndWithinItsLength() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();
		Map<String, Object> noWord = new HashMap<>();
		noWord.put("translation", "b");
		Map<String, Object> nullTranslation = row("a", null);

		// when teacher A adds the bad rows (a) to (i)
		var a = post(setup, payload("ru", list(noWord)));
		var b = post(setup, payload("ru", list(row("  ", "b"))));
		var c = post(setup, payload("ru", list(nullTranslation)));
		var d = post(setup, payload("ru", list(row("x", "y"), row("a", "\n\t"))));
		var e = post(setup, payload("ru", list(row("w".repeat(101), "b"))));
		var f = post(setup, payload("ru", list(row("a", "t".repeat(201)))));
		var g = post(setup, payload("ru", list((Object) null)));
		var h = post(setup, payload("ru", list(row("a", "b"), null)));
		Map<String, Object> noted = row("a", "b");
		noted.put("note", "x");
		var i = post(setup, payload("ru", list(noted)));
		// and the rows at the limit in English, in Cyrillic and in emoji
		var english = payload("ru", list(row("w".repeat(100), "t".repeat(200))));
		var cyrillic = payload("en", list(row("я".repeat(100), "я".repeat(200))));
		var emoji = payload("en", list(row(EMOJI.repeat(50), EMOJI.repeat(100))));
		var atLimit = List.of(post(setup, english), post(setup, cyrillic), post(setup, emoji));

		// then (a) and (c) are REQUIRED on the word and the translation of row 0
		expectValidation(a, error("payload.words[0].word", "REQUIRED"));
		expectValidation(c, error("payload.words[0].translation", "REQUIRED"));
		// and (b) is REQUIRED on the word, (d) on the translation of the second row
		expectValidation(b, error("payload.words[0].word", "REQUIRED"));
		expectValidation(d, error("payload.words[1].translation", "REQUIRED"));
		// and (e) and (f) are TOO_LONG
		expectValidation(e, error("payload.words[0].word", "TOO_LONG"));
		expectValidation(f, error("payload.words[0].translation", "TOO_LONG"));
		// and (g) and (h) are REQUIRED on the null row
		expectValidation(g, error("payload.words[0]", "REQUIRED"));
		expectValidation(h, error("payload.words[1]", "REQUIRED"));
		// and (i) is UNKNOWN_FIELD on payload
		expectValidation(i, error("payload", "UNKNOWN_FIELD"));
		// and the three at-limit items are 201 with the rows exactly as sent
		List<Map<String, Object>> sent = List.of(english, cyrillic, emoji);
		for (int n = 0; n < 3; n++) {
			atLimit.get(n).then().statusCode(201).body("payload", equalTo(sent.get(n)));
		}
		// and the part has exactly those three items
		assertEquals(3, countItems(setup.part()));
	}

	private static Response post(Setup setup, Map<String, Object> payload) {
		return setup.client().post(setup.items(), wordlist(payload));
	}
}
