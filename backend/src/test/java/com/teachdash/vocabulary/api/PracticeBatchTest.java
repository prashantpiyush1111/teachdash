package com.teachdash.vocabulary.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;
import com.teachdash.vocabulary.support.PracticeApiTest;

/** vocabulary R7: a student gets the next trainer batch. */
class PracticeBatchTest extends PracticeApiTest {

	/** 200 with no-store and exactly the batch properties. */
	private static Response assertBatch(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		assertEquals(Set.of("mode", "sourceLanguage", "translationLanguage", "pairs", "tasks"),
				response.jsonPath().getMap("$").keySet());
		return response;
	}

	private static List<Map<String, Object>> tasks(Response response) {
		return response.jsonPath().getList("tasks");
	}

	private static List<UUID> entryIds(Response response) {
		return response.jsonPath()
				.<String>getList("tasks.entryId")
				.stream()
				.map(UUID::fromString)
				.toList();
	}

	@SuppressWarnings("unchecked")
	private static List<String> options(Map<String, Object> task) {
		return (List<String>) task.get("options");
	}

	private static Map<String, Object> pair(String source, String translation, int total, int learned) {
		Map<String, Object> pair = new LinkedHashMap<>();
		pair.put("sourceLanguage", source);
		pair.put("translationLanguage", translation);
		pair.put("total", total);
		pair.put("learned", learned);
		return pair;
	}

	private static List<Map<String, Object>> pairs(Response response) {
		return response.jsonPath().getList("pairs");
	}

	private static void assertPair(Response response, String source, String translation) {
		assertEquals(source, response.jsonPath().getString("sourceLanguage"));
		assertEquals(translation, response.jsonPath().getString("translationLanguage"));
	}

	/** What this test data may differ by after normalisation: case, ё and a final punctuation mark. */
	private static String folded(String translation) {
		return translation.toLowerCase(Locale.ROOT).replace('ё', 'е').replaceAll("[.!]+$", "");
	}

	private void setCreatedAt(UUID entryId, Instant createdAt) {
		jdbc.sql("update vocabulary_entries set created_at = :at where id = :id")
				.param("at", Timestamp.from(createdAt))
				.param("id", entryId)
				.update();
	}

	@Test
	@DisplayName("[vocabulary/R7-S1] A batch has the exact shape for each mode")
	void aBatchHasTheExactShapeForEachMode() {
		// given a student with four never practised en to ru entries with contexts, newest first
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID first = student(teacher, "Anna", "anna@example.com", "ru");
		Instant now = Instant.now(clock);
		List<String> texts = List.of("  apple ", "pear", "plum", "fig");
		List<String> translations = List.of("Яблоко.", "груша", "слива", "инжир");
		List<String> contexts = List.of("Zq-context-1", "Zq-context-2", "Zq-context-3", "Zq-context-4");
		List<UUID> ids = new ArrayList<>();
		for (int i = 0; i < 4; i++) {
			ids.add(insertEntry(first, teacher, null, null, null, texts.get(i), translations.get(i),
					contexts.get(i), "en", "ru", now.minusSeconds(i)));
		}
		// and a second student with a ru to en entry
		UUID second = student(teacher, "Ben", "ben@example.com", "en");
		UUID fir = insertEntry(second, teacher, null, null, null, "Ёлка", "fir tree", "Zq-context-5", "ru", "en",
				now);
		TestClient anna = loggedInAs("anna@example.com");
		TestClient ben = loggedInAs("ben@example.com");

		// when the first student gets a CHOOSE and a TYPE batch, and the second a TYPE batch
		Response choose = batch(anna, "mode", "CHOOSE");
		Response type = batch(anna, "mode", "TYPE");
		Response other = batch(ben, "mode", "TYPE");

		// then each is 200 with no-store and exactly the properties, with the mode, pair and pairs
		assertBatch(choose);
		assertBatch(type);
		assertBatch(other);
		assertEquals("CHOOSE", choose.jsonPath().getString("mode"));
		assertEquals("TYPE", type.jsonPath().getString("mode"));
		for (Response response : List.of(choose, type)) {
			assertPair(response, "en", "ru");
			assertEquals(List.of(pair("en", "ru", 4, 0)), pairs(response));
		}
		// and the CHOOSE tasks are newest first with prompt text and the four translations as options
		assertEquals(ids, entryIds(choose));
		for (int i = 0; i < 4; i++) {
			Map<String, Object> task = tasks(choose).get(i);
			assertEquals(Set.of("entryId", "prompt", "options"), task.keySet());
			assertEquals(texts.get(i), task.get("prompt"));
			assertEquals(4, options(task).size());
			assertEquals(Set.copyOf(translations), Set.copyOf(options(task)));
		}
		// and the TYPE tasks have only entryId and prompt, the translation, and no text
		assertEquals(ids, entryIds(type));
		for (int i = 0; i < 4; i++) {
			assertEquals(Set.of("entryId", "prompt"), tasks(type).get(i).keySet());
			assertEquals(translations.get(i), tasks(type).get(i).get("prompt"));
		}
		assertAbsent(type, "apple", "pear\"", "plum", "fig\"");
		assertAbsent(type, contexts.toArray(String[]::new));
		assertAbsent(choose, contexts.toArray(String[]::new));
		// and the second student's task has the prompt fir tree, ru to en, and no "Ёлка"
		assertEquals(List.of(fir), entryIds(other));
		assertEquals("fir tree", tasks(other).get(0).get("prompt"));
		assertPair(other, "ru", "en");
		assertAbsent(other, "Ёлка", "Zq-context-5");
	}

	@Test
	@DisplayName("[vocabulary/R7-S2] Never practised first, then wrong, then the rest, and the same again")
	void neverPractisedFirstThenWrongThenTheRestAndTheSameAgain() {
		// given a student with entries of one pair with states and times set directly
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		Instant base = Instant.now(clock).minus(Duration.ofDays(1));
		// never practised: N1 older, N2 newer, and T1, T2 with equal createdAt older than N1
		UUID n1 = entry(student, teacher, "n1", "н1", "en", "ru", base.plusSeconds(20));
		UUID n2 = entry(student, teacher, "n2", "н2", "en", "ru", base.plusSeconds(21));
		// the T and W ids are chosen so that the signed order of UUID.compareTo differs from the database order
		UUID t1 = withId(entry(student, teacher, "t1", "т1", "en", "ru", base.plusSeconds(10)),
				"f0000000-0000-4000-8000-000000000001");
		UUID t2 = withId(entry(student, teacher, "t2", "т2", "en", "ru", base.plusSeconds(10)),
				"10000000-0000-4000-8000-000000000002");
		// wrong: W1 before W2 and W3, which were practised at the same time, W1 with the highest id
		// createdAt of the practised entries falls along the expected order here and is turned round below
		UUID w1 = withId(entry(student, teacher, "w1", "в1", "en", "ru", base.plusSeconds(100)),
				"ffffffff-0000-4000-8000-000000000003");
		UUID w2 = withId(entry(student, teacher, "w2", "в2", "en", "ru", base.plusSeconds(1)),
				"e0000000-0000-4000-8000-000000000004");
		UUID w3 = withId(entry(student, teacher, "w3", "в3", "en", "ru", base.plusSeconds(2)),
				"20000000-0000-4000-8000-000000000005");
		insertState(w1, 0, false, false, base.plusSeconds(300));
		insertState(w2, 0, false, false, base.plusSeconds(400));
		insertState(w3, 0, false, false, base.plusSeconds(400));
		// right and not learned: C1 practised before every W, C2 after
		UUID c1 = entry(student, teacher, "c1", "с1", "en", "ru", base.plusSeconds(200));
		UUID c2 = entry(student, teacher, "c2", "с2", "en", "ru", base.plusSeconds(3));
		insertState(c1, 2, false, true, base.plusSeconds(200));
		insertState(c2, 1, false, true, base.plusSeconds(500));
		// and a learned entry L practised before C1
		UUID l = entry(student, teacher, "l", "л", "en", "ru", base.plusSeconds(4));
		insertState(l, 3, true, true, base.plusSeconds(100));
		TestClient client = loggedInAs("anna@example.com");

		// when the student gets TYPE batches of 20 twice, of 3 and of 8, and a CHOOSE batch of 20
		Response all = batch(client, "mode", "TYPE", "size", "20");
		Response again = batch(client, "mode", "TYPE", "size", "20");
		Response three = batch(client, "mode", "TYPE", "size", "3");
		Response eight = batch(client, "mode", "TYPE", "size", "8");
		Response choose = batch(client, "mode", "CHOOSE", "size", "20");

		// then the tasks are N2, N1, T2, T1, W1, W3, W2, C1, C2 and not L
		List<UUID> expected = List.of(n2, n1, t2, t1, w1, w3, w2, c1, c2);
		assertBatch(all);
		assertEquals(expected, entryIds(all));
		// and the second TYPE batch and the CHOOSE batch have the same order, the shorter ones are prefixes
		assertBatch(again);
		assertEquals(expected, entryIds(again));
		assertBatch(choose);
		assertEquals(expected, entryIds(choose));
		assertBatch(three);
		assertEquals(expected.subList(0, 3), entryIds(three));
		assertBatch(eight);
		assertEquals(expected.subList(0, 8), entryIds(eight));
		assertEquals(c1, entryIds(eight).get(7));
		// and with createdAt of the practised entries turned round, rising along the expected order, it is the same
		List<UUID> practised = List.of(w1, w3, w2, c1, c2);
		for (int i = 0; i < practised.size(); i++) {
			setCreatedAt(practised.get(i), base.plusSeconds(i + 1));
		}
		Response turned = batch(client, "mode", "TYPE", "size", "20");
		assertBatch(turned);
		assertEquals(expected, entryIds(turned));
	}

	@Test
	@DisplayName("[vocabulary/R7-S3] The size has a default and bounds, and bad parameters are named")
	void theSizeHasADefaultAndBoundsAndBadParametersAreNamed() {
		// given a student with 25 never practised entries of one pair
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		for (int i = 0; i < 25; i++) {
			enRu(student, teacher, "word" + i, "слово" + i);
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student gets batches with good and bad parameters
		Response byDefault = batch(client, "mode", "TYPE");
		Response one = batch(client, "mode", "TYPE", "size", "1");
		Response twenty = batch(client, "mode", "TYPE", "size", "20");
		List<Response> bad = List.of(
				batch(client, "mode", "TYPE", "size", "0"),
				batch(client, "mode", "TYPE", "size", "21"),
				batch(client, "mode", "TYPE", "size", "abc"),
				batch(client, "mode", "TYPE", "size", "1.5"),
				batch(client),
				batch(client, "mode", ""),
				batch(client, "mode", "choose"),
				batch(client, "mode", "READ"),
				batch(client, "size", "0", "sourceLanguage", "en"),
				batch(client, "mode", " "));

		// then the first three have 10, 1 and 20 tasks
		assertBatch(byDefault);
		assertEquals(10, tasks(byDefault).size());
		assertBatch(one);
		assertEquals(1, tasks(one).size());
		assertBatch(twenty);
		assertEquals(20, tasks(twenty).size());
		// and every other is 400 with exactly these errors
		assertValidationFailed(bad.get(0), error("size", "INVALID_FORMAT"));
		assertValidationFailed(bad.get(1), error("size", "INVALID_FORMAT"));
		assertValidationFailed(bad.get(2), error("size", "INVALID_TYPE"));
		assertValidationFailed(bad.get(3), error("size", "INVALID_TYPE"));
		assertValidationFailed(bad.get(4), error("mode", "REQUIRED"));
		assertValidationFailed(bad.get(5), error("mode", "REQUIRED"));
		assertValidationFailed(bad.get(6), error("mode", "INVALID_FORMAT"));
		assertValidationFailed(bad.get(7), error("mode", "INVALID_FORMAT"));
		assertValidationFailed(bad.get(8), error("mode", "REQUIRED"), error("size", "INVALID_FORMAT"),
				error("translationLanguage", "INVALID_FORMAT"));
		assertValidationFailed(bad.get(9), error("mode", "REQUIRED"));
		// and no body contains "abc" or "READ"
		bad.forEach(response -> assertAbsent(response, "abc", "READ"));
	}

	@Test
	@DisplayName("[vocabulary/R7-S4] With no pair the batch takes the pair with most entries")
	void withNoPairTheBatchTakesThePairWithMostEntries() {
		// given student X with 3 learned en to ru, 2 ru to en and 2 en to de entries, the newest of the four ru to en
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID x = student(teacher, "Xenia", "x@example.com", "ru");
		Instant now = Instant.now(clock);
		for (int i = 0; i < 3; i++) {
			learned(entry(x, teacher, "en" + i, "ру" + i, "en", "ru", now.minusSeconds(100 + i)));
		}
		entry(x, teacher, "кот", "cat", "ru", "en", now.minusSeconds(1));
		entry(x, teacher, "дом", "house", "ru", "en", now.minusSeconds(40));
		entry(x, teacher, "apple", "Apfel", "en", "de", now.minusSeconds(10));
		entry(x, teacher, "pear", "Birne", "en", "de", now.minusSeconds(20));
		// and student Y with one entry in each of three pairs, all with equal createdAt
		UUID y = student(teacher, "Yan", "y@example.com", "ru");
		entry(y, teacher, "apple", "яблоко", "en", "ru", now);
		entry(y, teacher, "apple", "Apfel", "en", "de", now);
		UUID baum = entry(y, teacher, "Baum", "дерево", "de", "ru", now);
		// and student Z with a full tie that only the translation language decides; a hash map yields es first
		UUID z = student(teacher, "Zoe", "z@example.com", "ru");
		entry(z, teacher, "apple", "manzana", "en", "es", now);
		entry(z, teacher, "apple", "Apfel", "en", "de", now);
		TestClient xClient = loggedInAs("x@example.com");
		TestClient yClient = loggedInAs("y@example.com");
		TestClient zClient = loggedInAs("z@example.com");

		// when X, Y and Z get a TYPE batch with no languages
		Response xBatch = batch(xClient, "mode", "TYPE");
		Response yBatch = batch(yClient, "mode", "TYPE");
		Response zBatch = batch(zClient, "mode", "TYPE");

		// then X's batch is en to ru with no tasks and the pairs ordered by total, then by the newest entry
		assertBatch(xBatch);
		assertPair(xBatch, "en", "ru");
		assertEquals(List.of(), tasks(xBatch));
		assertEquals(List.of(pair("en", "ru", 3, 3), pair("ru", "en", 2, 0), pair("en", "de", 2, 0)),
				pairs(xBatch));
		// and Y's batch is de to ru, a full tie going by the source and then the translation language
		assertBatch(yBatch);
		assertPair(yBatch, "de", "ru");
		assertEquals(List.of(pair("de", "ru", 1, 0), pair("en", "de", 1, 0), pair("en", "ru", 1, 0)),
				pairs(yBatch));
		// and its tasks are of that pair only, not of the other pair with the same translation language
		assertEquals(List.of(baum), entryIds(yBatch));
		// and Z's equal source languages go by the translation language
		assertBatch(zBatch);
		assertPair(zBatch, "en", "de");
		assertEquals(List.of(pair("en", "de", 1, 0), pair("en", "es", 1, 0)), pairs(zBatch));
	}

	@Test
	@DisplayName("[vocabulary/R7-S5] A named pair is used, and both languages go together")
	void aNamedPairIsUsedAndBothLanguagesGoTogether() {
		// given a student with 3 en to ru entries and 1 en to de entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		Instant now = Instant.now(clock);
		List<UUID> russian = List.of(
				entry(student, teacher, "apple", "яблоко", "en", "ru", now.minusSeconds(1)),
				entry(student, teacher, "pear", "груша", "en", "ru", now.minusSeconds(2)),
				entry(student, teacher, "plum", "слива", "en", "ru", now.minusSeconds(3)));
		UUID german = entry(student, teacher, "fig", "Feige", "en", "de", now);
		List<Map<String, Object>> both = List.of(pair("en", "ru", 3, 0), pair("en", "de", 1, 0));
		TestClient client = loggedInAs("anna@example.com");

		// when the student gets TYPE batches with each combination of languages, and fr to ru in both modes
		Response named = batch(client, "mode", "TYPE", "sourceLanguage", "en", "translationLanguage", "de");
		Response onlySource = batch(client, "mode", "TYPE", "sourceLanguage", "en");
		Response onlyTranslation = batch(client, "mode", "TYPE", "translationLanguage", "de");
		Response blank = batch(client, "mode", "TYPE", "sourceLanguage", "en", "translationLanguage", " ");
		Response empty = batch(client, "mode", "TYPE", "sourceLanguage", "", "translationLanguage", "");
		Response spaces = batch(client, "mode", "TYPE", "sourceLanguage", " ", "translationLanguage", " ");
		Response upper = batch(client, "mode", "TYPE", "sourceLanguage", "EN", "translationLanguage", "ru");
		Response bad = batch(client, "mode", "TYPE", "sourceLanguage", "eng", "translationLanguage", "r1");
		Response frType = batch(client, "mode", "TYPE", "sourceLanguage", "fr", "translationLanguage", "ru");
		Response frChoose = batch(client, "mode", "CHOOSE", "sourceLanguage", "fr", "translationLanguage", "ru");

		// then the named pair has its one task and both pairs
		assertBatch(named);
		assertPair(named, "en", "de");
		assertEquals(List.of(german), entryIds(named));
		assertEquals(both, pairs(named));
		// and one language alone is INVALID_FORMAT on the missing one
		assertValidationFailed(onlySource, error("translationLanguage", "INVALID_FORMAT"));
		assertValidationFailed(onlyTranslation, error("sourceLanguage", "INVALID_FORMAT"));
		assertValidationFailed(blank, error("translationLanguage", "INVALID_FORMAT"));
		// and both empty gives the default batch
		assertBatch(empty);
		assertPair(empty, "en", "ru");
		assertEquals(russian, entryIds(empty));
		// and both blank gives it too
		assertBatch(spaces);
		assertPair(spaces, "en", "ru");
		assertEquals(russian, entryIds(spaces));
		// and malformed codes are named
		assertValidationFailed(upper, error("sourceLanguage", "INVALID_FORMAT"));
		assertValidationFailed(bad, error("sourceLanguage", "INVALID_FORMAT"),
				error("translationLanguage", "INVALID_FORMAT"));
		// and both fr to ru batches are empty with the student's pairs
		for (Response response : List.of(frType, frChoose)) {
			assertBatch(response);
			assertPair(response, "fr", "ru");
			assertEquals(List.of(), tasks(response));
			assertEquals(both, pairs(response));
		}
	}

	@Test
	@DisplayName("[vocabulary/R7-S6] An empty dictionary and a fully learned pair give no tasks")
	void anEmptyDictionaryAndAFullyLearnedPairGiveNoTasks() {
		// given a student with no entries, and a second student with 2 learned ru to en entries
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		student(teacher, "Anna", "anna@example.com", "ru");
		UUID second = student(teacher, "Ben", "ben@example.com", "en");
		learned(ruEn(second, teacher, "Кот", "cat"));
		learned(ruEn(second, teacher, "Дом", "house"));
		TestClient anna = loggedInAs("anna@example.com");
		TestClient ben = loggedInAs("ben@example.com");

		// when both get their batches
		List<Response> noPair = List.of(batch(anna, "mode", "CHOOSE"), batch(anna, "mode", "TYPE"));
		Response named = batch(anna, "mode", "CHOOSE", "sourceLanguage", "en", "translationLanguage", "ru");
		List<Response> allLearned = List.of(batch(ben, "mode", "CHOOSE"), batch(ben, "mode", "TYPE"));

		// then the first two have no languages, no pairs and no tasks
		for (Response response : noPair) {
			assertBatch(response);
			assertNull(response.jsonPath().getString("sourceLanguage"));
			assertNull(response.jsonPath().getString("translationLanguage"));
			assertEquals(List.of(), pairs(response));
			assertEquals(List.of(), tasks(response));
		}
		// and the named one has the languages as asked
		assertBatch(named);
		assertPair(named, "en", "ru");
		assertEquals(List.of(), pairs(named));
		assertEquals(List.of(), tasks(named));
		// and the second student's batches have no tasks and the learned pair
		for (Response response : allLearned) {
			assertBatch(response);
			assertEquals(List.of(), tasks(response));
			assertEquals(List.of(pair("ru", "en", 2, 2)), pairs(response));
		}
	}

	@Test
	@DisplayName("[vocabulary/R7-S7] CHOOSE needs four different translations, learned entries included")
	void chooseNeedsFourDifferentTranslationsLearnedEntriesIncluded() {
		// given a student with en to ru entries of three different translations and a ru to en entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		List<UUID> notPlum = new ArrayList<>(List.of(
				enRu(student, teacher, "apple", "яблоко"),
				enRu(student, teacher, "apples", "Яблоко!"),
				enRu(student, teacher, "pear", "груша"),
				enRu(student, teacher, "pears", "ГРУША")));
		UUID plum = enRu(student, teacher, "plum", "слива");
		ruEn(student, teacher, "Кот", "cat");
		TestClient client = loggedInAs("anna@example.com");

		// when the student gets a CHOOSE and a TYPE batch for en to ru
		Response choose = batch(client, "mode", "CHOOSE", "sourceLanguage", "en", "translationLanguage", "ru");
		Response type = batch(client, "mode", "TYPE", "sourceLanguage", "en", "translationLanguage", "ru");

		// then CHOOSE is 409 with no errors and no-store, and TYPE has 5 tasks
		assertConflict(choose, "NOT_ENOUGH_ENTRIES");
		assertBatch(type);
		assertEquals(5, tasks(type).size());

		// when a fourth translation is learned and every other entry but plum is made learned
		learned(enRu(student, teacher, "fig", "инжир"));
		notPlum.forEach(this::learned);
		Response again = batch(client, "mode", "CHOOSE", "sourceLanguage", "en", "translationLanguage", "ru");

		// then the one task is plum, with one option of each translation
		assertBatch(again);
		assertEquals(List.of(plum), entryIds(again));
		List<String> options = options(tasks(again).get(0));
		assertEquals(4, options.size());
		assertTrue(options.contains("слива"), options.toString());
		assertTrue(options.contains("инжир"), options.toString());
		assertEquals(1, options.stream().filter(List.of("яблоко", "Яблоко!")::contains).count());
		assertEquals(1, options.stream().filter(List.of("груша", "ГРУША")::contains).count());
	}

	/** The invariants of one CHOOSE task. */
	private static void assertOptions(Map<String, Object> task, String right, Set<String> own) {
		List<String> options = options(task);
		assertEquals(4, options.size(), options.toString());
		assertEquals(4, options.stream().map(PracticeBatchTest::folded).distinct().count(), options.toString());
		assertEquals(1, options.stream().filter(right::equals).count(), options.toString());
		assertTrue(own.containsAll(options), options.toString());
	}

	@Test
	@DisplayName("[vocabulary/R7-S8] Options come from the student's own pair, are different and vary")
	void optionsComeFromTheStudentsOwnPairAreDifferentAndVary() {
		// given student X with 8 en to ru entries of different translations, some learned, apple the newest
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID x = student(teacherA, "Xenia", "x@example.com", "ru");
		Instant now = Instant.now(clock);
		Map<UUID, String> texts = new LinkedHashMap<>();
		Map<UUID, String> translations = new LinkedHashMap<>();
		List<String> words = List.of("яблоко", "груша", "слива", "инжир", "вишня", "дыня", "арбуз", "манго",
				"Яблоко.", "Груша!");
		for (int i = 0; i < words.size(); i++) {
			String text = i == 0 ? "apple" : "own" + i;
			UUID id = entry(x, teacherA, text, words.get(i), "en", "ru", now.minusSeconds(i));
			texts.put(id, text);
			translations.put(id, words.get(i));
		}
		UUID apple = translations.keySet().iterator().next();
		List<UUID> ids = List.copyOf(translations.keySet());
		learned(ids.get(2));
		learned(ids.get(3));
		// and en to de entries of X
		entry(x, teacherA, "tree", "Baum", "en", "de", now);
		entry(x, teacherA, "house", "Haus", "en", "de", now);
		// and en to ru entries of student Y of the same teacher and student Z of another teacher
		UUID y = student(teacherA, "Yan", "y@example.com", "ru");
		UUID z = student(teacherB, "Zoe", "z@example.com", "ru");
		for (int i = 0; i < 4; i++) {
			entry(y, teacherA, "yword" + i, "игрек" + i, "en", "ru", now.plusSeconds(10));
			entry(z, teacherB, "zword" + i, "зет" + i, "en", "ru", now.plusSeconds(10));
		}
		TestClient client = loggedInAs("x@example.com");
		Set<String> own = Set.copyOf(words);

		// when X gets 50 CHOOSE batches of 1, one of 20 and a TYPE batch of 20
		List<Response> single = new ArrayList<>();
		for (int i = 0; i < 50; i++) {
			single.add(batch(client, "mode", "CHOOSE", "size", "1", "sourceLanguage", "en", "translationLanguage",
					"ru"));
		}
		Response choose = batch(client, "mode", "CHOOSE", "size", "20", "sourceLanguage", "en",
				"translationLanguage", "ru");
		Response type = batch(client, "mode", "TYPE", "size", "20", "sourceLanguage", "en",
				"translationLanguage", "ru");

		// then every CHOOSE task has 4 different own options with the right one exactly once
		Set<UUID> unlearned = new HashSet<>(ids);
		unlearned.remove(ids.get(2));
		unlearned.remove(ids.get(3));
		Set<Integer> positions = new HashSet<>();
		Set<Set<String>> sets = new HashSet<>();
		for (Response response : single) {
			assertBatch(response);
			assertEquals(List.of(apple), entryIds(response));
			Map<String, Object> task = tasks(response).get(0);
			assertEquals("apple", task.get("prompt"));
			assertOptions(task, "яблоко", own);
			positions.add(options(task).indexOf("яблоко"));
			sets.add(Set.copyOf(options(task)));
		}
		assertBatch(choose);
		assertEquals(unlearned, Set.copyOf(entryIds(choose)));
		assertEquals(unlearned.size(), tasks(choose).size());
		for (Map<String, Object> task : tasks(choose)) {
			UUID id = UUID.fromString((String) task.get("entryId"));
			assertEquals(texts.get(id), task.get("prompt"));
			assertOptions(task, translations.get(id), own);
		}
		// and nothing is of Y, Z or the de pair, and pairs counts only X's entries
		assertBatch(type);
		assertEquals(unlearned, Set.copyOf(entryIds(type)));
		for (Map<String, Object> task : tasks(type)) {
			assertEquals(translations.get(UUID.fromString((String) task.get("entryId"))), task.get("prompt"));
		}
		for (Response response : List.of(choose, type, single.get(0))) {
			assertAbsent(response, "игрек", "зет", "yword", "zword", "Baum", "Haus");
			assertEquals(List.of(pair("en", "ru", 10, 2), pair("en", "de", 2, 0)), pairs(response));
		}
		// and over the 50 batches the right option moves and the option sets differ
		assertTrue(positions.size() > 1, "one position only: " + positions);
		assertTrue(sets.size() > 1, "one option set only");
	}

	@Test
	@DisplayName("[vocabulary/R7-S9] Entries whose source is gone or closed are practised like the others")
	void entriesWhoseSourceIsGoneOrClosedArePractisedLikeTheOthers() {
		// given a student with entries from a course of a teacher who then removed the student
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID former = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID student = student(former, "Anna", "anna@example.com", "ru");
		UUID formerCourse = createCourse(former, "Former", "ru", "en");
		assignCourse(formerCourse, student);
		Map<UUID, String> texts = new LinkedHashMap<>();
		Instant now = Instant.now(clock);
		texts.put(insertEntry(student, former, formerCourse, null, null, "removed", "т1", null, "en", "ru", now),
				"removed");
		loggedInAs("b@example.com").delete("/api/teacher/students/" + student).then().statusCode(204);
		assignStudent(teacher, student);
		// and from a closed lesson, a deleted lesson, an unassigned course and a deleted course
		UUID course = createCourse(teacher, "English B1", "ru", "en");
		assignCourse(course, student);
		OpenLesson closed = openLessonWithItem(teacher, course, student, "Closed", 1);
		OpenLesson deleted = openLessonWithItem(teacher, course, student, "Deleted", 2);
		UUID unassigned = createCourse(teacher, "Unassigned", "ru", "en");
		assignCourse(unassigned, student);
		UUID gone = createCourse(teacher, "Gone", "ru", "en");
		assignCourse(gone, student);
		texts.put(insertEntry(student, teacher, course, closed.lessonId(), closed.itemId(), "closed", "т2", null,
				"en", "ru", now), "closed");
		texts.put(insertEntry(student, teacher, course, deleted.lessonId(), null, "deleted", "т3", null, "en", "ru",
				now), "deleted");
		texts.put(insertEntry(student, teacher, unassigned, null, null, "unassigned", "т4", null, "en", "ru", now),
				"unassigned");
		texts.put(insertEntry(student, teacher, gone, null, null, "gone", "т5", null, "en", "ru", now), "gone");
		jdbc.sql("delete from lesson_access where lesson_id = :id").param("id", closed.lessonId()).update();
		TestClient teacherClient = loggedInAs("a@example.com");
		teacherClient.delete("/api/teacher/courses/" + course + "/lessons/" + deleted.lessonId())
				.then()
				.statusCode(204);
		teacherClient.delete("/api/teacher/courses/" + unassigned + "/students/" + student).then().statusCode(204);
		teacherClient.delete("/api/teacher/courses/" + gone).then().statusCode(204);
		TestClient client = loggedInAs("anna@example.com");

		// when the student gets a TYPE batch and answers each task right
		Response response = batch(client, "mode", "TYPE");

		// then the batch has all five entries and every answer is right with streak 1
		assertBatch(response);
		assertEquals(5, tasks(response).size());
		assertEquals(texts.keySet(), Set.copyOf(entryIds(response)));
		for (UUID id : entryIds(response)) {
			assertResult(answer(client, id, "TYPE", texts.get(id)), true, texts.get(id), 1, false);
		}
	}

	@Test
	@DisplayName("[vocabulary/R7-S10] Only students with an active session get a batch, before any 400")
	void onlyStudentsWithAnActiveSessionGetABatchBeforeAny400() {
		// given a teacher, an admin, a deactivated student with an old session and a client with no session
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID active = student(teacher, "Anna", "anna@example.com", "ru");
		enRu(active, teacher, "apple", "яблоко");
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		UUID gone = student(teacher, "Gone", "gone@example.com", "ru");
		TestClient deactivated = loggedInAs("gone@example.com");
		setInactive(gone);
		TestClient anonymous = newClient();

		// when each gets a batch with no mode, size 0 and only sourceLanguage, and an active student a TYPE batch
		String[] bad = { "size", "0", "sourceLanguage", "en" };
		Response byTeacher = batch(teacherClient, bad);
		Response byAdmin = batch(admin, bad);
		Response byDeactivated = batch(deactivated, bad);
		Response byAnonymous = batch(anonymous, bad);
		Response allowed = batch(loggedInAs("anna@example.com"), "mode", "TYPE");

		// then the teacher and the admin get 403 and the others 401
		assertForbidden(byTeacher);
		assertForbidden(byAdmin);
		assertUnauthenticated(byDeactivated);
		assertUnauthenticated(byAnonymous);
		// and the active student's batch is 200
		assertBatch(allowed);
	}

	@Test
	@DisplayName("[vocabulary/R7-S11] Answers through the endpoint decide the next batch")
	void answersThroughTheEndpointDecideTheNextBatch() {
		// given a student with six never practised en to ru entries A to F
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = student(teacher, "Anna", "anna@example.com", "ru");
		Instant base = Instant.now(clock);
		Map<String, UUID> ids = new LinkedHashMap<>();
		List<String> names = List.of("A", "B", "C", "D", "E", "F");
		for (int i = 0; i < names.size(); i++) {
			ids.put(names.get(i), entry(student, teacher, names.get(i), "перевод " + names.get(i), "en", "ru",
					base.minusSeconds(i)));
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student answers B wrong, A right, D wrong and right, E right and wrong, C right three times
		List<Response> answers = new ArrayList<>();
		for (String step : List.of("B wrong", "A right", "D wrong", "D right", "E right", "E wrong", "C right",
				"C right", "C right")) {
			String name = step.substring(0, 1);
			testClock().advance(Duration.ofSeconds(10));
			answers.add(answer(client, ids.get(name), "TYPE", step.endsWith("right") ? name : "zzz"));
		}
		Response first = batch(client, "mode", "TYPE");
		// and then answers C wrong
		testClock().advance(Duration.ofSeconds(10));
		answers.add(answer(client, ids.get("C"), "TYPE", "zzz"));
		Response second = batch(client, "mode", "TYPE");

		// then every answer is 200 and the first batch is F, B, E, A, D without the learned C
		answers.forEach(response -> response.then().statusCode(200));
		assertBatch(first);
		assertEquals(List.of(ids.get("F"), ids.get("B"), ids.get("E"), ids.get("A"), ids.get("D")),
				entryIds(first));
		// and the second is F, B, E, C, A, D
		assertBatch(second);
		assertEquals(List.of(ids.get("F"), ids.get("B"), ids.get("E"), ids.get("C"), ids.get("A"), ids.get("D")),
				entryIds(second));
	}
}
