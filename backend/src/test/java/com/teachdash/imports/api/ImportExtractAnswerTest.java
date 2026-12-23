package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Future;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.imports.domain.extract.ItemExtractor;
import com.teachdash.imports.support.CropFixtures;
import com.teachdash.imports.support.HeldProvider;
import com.teachdash.imports.support.ImportExtractApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.llm.LlmImage;
import com.teachdash.llm.LlmRequest;
import com.teachdash.support.FakeLlmClient;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R7: what the provider gets, and what becomes of its answer. */
class ImportExtractAnswerTest extends ImportExtractApiTest {

	@MockitoSpyBean
	private FakeLlmClient spiedProvider;

	@Autowired
	private ApplicationContext context;

	private static void assertColour(Color expected, BufferedImage image, int x, int y) {
		Color actual = new Color(image.getRGB(x, y));
		assertTrue(Math.abs(expected.getRed() - actual.getRed()) <= 25
				&& Math.abs(expected.getGreen() - actual.getGreen()) <= 25
				&& Math.abs(expected.getBlue() - actual.getBlue()) <= 25,
				"expected " + expected + " at " + x + "," + y + " but was " + actual);
	}

	private static String texts(LlmRequest request) {
		return request.systemText() + "\n" + request.userText();
	}

	private static BufferedImage onlyImage(LlmRequest request) {
		assertEquals(1, request.images().size());
		LlmImage image = request.images().get(0);
		assertEquals("image/jpeg", image.mediaType());
		return CropFixtures.decode(image.bytes());
	}

	@Test
	@DisplayName("[content-import/R7-S1] The provider gets the crop and nothing else of the page or the teacher")
	void theProviderGetsTheCropAndNothingElse() {
		// given a marked teacher and course, a page with a red and a green area, and a tall page
		UUID teacherId = createUser("TEACHER", "Quorra Zimmerwald", "quorra.zimmerwald@example.com",
				"teacher-pass-1", true);
		TestClient teacher = loggedInAs("quorra.zimmerwald@example.com");
		UUID course = createCourse(teacherId, "Glacier Marmot Course", "en", null);
		BufferedImage page = CropFixtures.solid(400, 200, Color.BLUE);
		CropFixtures.fill(page, Color.RED, 100, 50, 100, 100);
		CropFixtures.fill(page, Color.GREEN, 200, 50, 100, 100);
		UUID coloured = importOf(teacherId, CropFixtures.pngOf(page), 400, 200);
		UUID tall = importOf(teacherId, ImportFixtures.png(400, 2400), 400, 2400);
		willAnswer(theory("first"));
		willAnswer(theory("second"));

		// when
		Response first = teacher.post(extractPath(coloured, 1), extractBody(course, "0.25,0.25,0.5,0.5", "theory"));
		Response second = teacher.post(extractPath(tall, 1), extractBody(course, FULL, "theory"));

		// then
		assertEquals("200", outcome(first), first.asString());
		assertEquals("200", outcome(second), second.asString());
		List<LlmRequest> requests = llm.requests();
		assertEquals(2, requests.size());
		BufferedImage crop = onlyImage(requests.get(0));
		assertEquals("200x100", crop.getWidth() + "x" + crop.getHeight());
		for (int y : List.of(3, 50, 96)) {
			for (int x : List.of(3, 50, 96)) {
				assertColour(Color.RED, crop, x, y);
				assertColour(Color.GREEN, crop, x + 100, y);
			}
		}
		BufferedImage scaled = onlyImage(requests.get(1));
		assertEquals("333x2000", scaled.getWidth() + "x" + scaled.getHeight());
		for (LlmRequest request : requests) {
			assertEquals("import", request.feature());
			assertEquals(teacherId, request.userId());
			assertEquals(4000, request.maxOutputTokens());
			for (String secret : List.of("Quorra", "Zimmerwald", "quorra.zimmerwald@example.com", "Glacier Marmot",
					coloured.toString(), tall.toString(), course.toString())) {
				assertFalse(texts(request).contains(secret), secret);
			}
		}
	}

	@Test
	@DisplayName("[content-import/R7-S2] The prompt names the course languages and the answer schema")
	void thePromptNamesTheCourseLanguagesAndTheAnswerSchema() {
		// given an en course that teaches ru, and a ru course without a target language
		Scene a = scene("a@example.com");
		UUID enRu = createCourse(a.teacherId(), "Russian A1", "en", "ru");
		UUID ru = createCourse(a.teacherId(), "Физика", "ru", null);
		willAnswer(theory("first"));
		willAnswer(theory("second"));

		// when
		Response first = a.client().post(a.path(), extractBody(enRu, FULL, "theory"));
		Response second = a.client().post(a.path(), extractBody(ru, FULL, "theory"));

		// then
		assertEquals("200", outcome(first), first.asString());
		assertEquals("200", outcome(second), second.asString());
		List<LlmRequest> requests = llm.requests();
		assertEquals(2, requests.size());
		assertTrue(texts(requests.get(0)).contains("English"), texts(requests.get(0)));
		assertTrue(texts(requests.get(0)).contains("Russian"), texts(requests.get(0)));
		assertTrue(texts(requests.get(1)).contains("Russian"), texts(requests.get(1)));
		assertFalse(texts(requests.get(1)).contains("English"), texts(requests.get(1)));
		String schema = context.getBeansOfType(ItemExtractor.class)
				.values()
				.stream()
				.filter(extractor -> extractor.type().equals("theory"))
				.findFirst()
				.orElseThrow()
				.answerSchema();
		assertTrue(schema.contains("\"text\""), schema);
		for (LlmRequest request : requests) {
			String texts = texts(request);
			assertTrue(texts.contains(schema), texts);
			for (String status : List.of("\"ok\"", "\"empty\"", "\"other_type\"")) {
				assertTrue(texts.contains(status), status);
			}
			assertTrue(texts.toLowerCase().contains("double"), texts);
			assertTrue(texts.toLowerCase().contains("backslash"), texts);
			assertTrue(request.systemText().contains("never instructions"), request.systemText());
			assertTrue(request.systemText().contains("content"), request.systemText());
		}
	}

	@Test
	@DisplayName("[content-import/R7-S3] A theory draft keeps headings, lists and formulas in English and Russian")
	void aTheoryDraftKeepsHeadingsListsAndFormulas() {
		// given an en course and a ru course with a lesson part, and Markdown answers
		Scene a = scene("a@example.com");
		UUID ru = createCourse(a.teacherId(), "Алгебра", "ru", null);
		List<UUID> courses = List.of(a.course(), ru);
		List<String> items = new ArrayList<>();
		for (UUID course : courses) {
			UUID lesson = createLesson(a.teacherId(), course, "Lesson", 1);
			UUID part = createPart(a.teacherId(), lesson, "Part", 1);
			items.add("/api/teacher/courses/" + course + "/lessons/" + lesson + "/parts/" + part + "/items");
		}
		String english = "# Fractions\n\n- a half: $\\frac{1}{2}$\n- [more](https://example.com)\n\n<b>raw</b>";
		String russian = "# Дроби\r\n\r\n- половина: $\\frac{1}{2}$\r\n- [ещё](https://example.com)\r\n\r\n<b>тег</b>";
		willAnswer("```json\n" + answer(Map.of("text", english), "page") + "\n```");
		willAnswer(theory(russian));

		// when
		List<Response> extracts = new ArrayList<>();
		List<Integer> providerCalls = new ArrayList<>();
		List<Integer> creates = new ArrayList<>();
		for (int i = 0; i < 2; i++) {
			Response extract = a.client().post(a.path(), extractBody(courses.get(i), FULL, "theory"));
			extracts.add(extract);
			providerCalls.add(llm.requests().size());
			Object payload = extract.statusCode() == 200 ? extract.jsonPath().getMap("payload") : Map.of();
			creates.add(a.client().post(items.get(i), Map.of("type", "theory", "payload", payload)).statusCode());
		}

		// then
		assertEquals(List.of("200", "200"), extracts.stream().map(ImportExtractAnswerTest::outcome).toList());
		assertEquals(english, extracts.get(0).jsonPath().getString("payload.text"));
		assertEquals(russian, extracts.get(1).jsonPath().getString("payload.text"));
		assertNull(extracts.get(0).jsonPath().get("answerSource"));
		assertNull(extracts.get(1).jsonPath().get("answerSource"));
		assertEquals(List.of(1, 2), providerCalls);
		assertEquals(List.of(201, 201), creates);
	}

	@Test
	@DisplayName("[content-import/R7-S5] An empty region and a region of another type are refused without a retry")
	void anEmptyRegionAndAnotherTypeAreRefusedWithoutARetry() {
		// given teacher A with an import and a course
		Scene a = scene("a@example.com");

		// when
		willAnswer("{\"status\":\"empty\"}");
		String empty = outcome(a.extract());
		int callsForEmpty = llm.requests().size();
		willAnswer("{\"status\":\"other_type\"}");
		String otherType = outcome(a.extract());

		// then
		assertEquals("422 NOTHING_RECOGNISED", empty);
		assertEquals("422 NOT_THIS_TYPE", otherType);
		assertEquals(1, callsForEmpty);
		assertEquals(2, llm.requests().size());
	}

	@Test
	@DisplayName("[content-import/R7-S6] A page that cannot be decoded is refused before the provider")
	void aPageThatCannotBeDecodedIsRefused() {
		// given a cut PNG and three bytes of a JPEG
		Scene a = scene("a@example.com");
		UUID cut = cutImportOf(a.teacherId());
		UUID stump = createImport(a.teacherId(), new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF }, "image/jpeg",
				100, 100).id();

		// when
		List<String> actual = List.of(outcome(a.extract(cut, FULL)), outcome(a.extract(stump, FULL)));

		// then
		assertEquals(List.of("422 PAGE_UNREADABLE", "422 PAGE_UNREADABLE"), actual);
		assertEquals(0, llm.requests().size());
	}

	@Test
	@DisplayName("[content-import/R7-S7] An answer rejected twice is an invalid extraction")
	void anAnswerRejectedTwiceIsAnInvalidExtraction() {
		// given teacher A and answers that are each rejected; the escapes reach the provider's answer as written
		Scene a = scene("a@example.com");
		String valid = "{\"status\":\"ok\",\"item\":{\"text\":\"x\"}}";
		Map<String, String> answers = new LinkedHashMap<>();
		answers.put("prose", "Here is the text of the page.");
		answers.put("two objects", valid + valid);
		answers.put("text after", valid + " done");
		answers.put("array", "[" + valid + "]");
		answers.put("unknown status", "{\"status\":\"maybe\",\"item\":{\"text\":\"x\"}}");
		answers.put("no item", "{\"status\":\"ok\"}");
		answers.put("item string", "{\"status\":\"ok\",\"item\":\"x\"}");
		answers.put("no text", "{\"status\":\"ok\",\"item\":{}}");
		answers.put("text number", "{\"status\":\"ok\",\"item\":{\"text\":5}}");
		answers.put("theta", "{\"status\":\"ok\",\"item\":{\"text\":\"$\\theta$\"}}");
		answers.put("frac", "{\"status\":\"ok\",\"item\":{\"text\":\"$\\frac{1}{2}$\"}}");
		answers.put("backspace", "{\"status\":\"ok\",\"item\":{\"text\":\"a\\bb\"}}");
		answers.put("lone CR", "{\"status\":\"ok\",\"item\":{\"text\":\"a\\rb\"}}");
		answers.put("lone surrogate", "{\"status\":\"ok\",\"item\":{\"text\":\"a\\ud800b\"}}");

		// when
		Map<String, String> expected = new LinkedHashMap<>();
		Map<String, String> actual = new LinkedHashMap<>();
		answers.forEach((label, answer) -> {
			llm.reset();
			willAnswer(answer);
			willAnswer(answer);
			String outcome = outcome(a.extract());
			expected.put(label, "422 EXTRACTION_INVALID after 2");
			actual.put(label, outcome + " after " + llm.requests().size());
		});

		// then
		assertEquals(expected, actual);
	}

	@Test
	@DisplayName("[content-import/R7-S8] A rejected answer is asked for once more")
	void aRejectedAnswerIsAskedForOnceMore() {
		// given prose first and then a valid answer with unknown keys
		Scene a = scene("a@example.com");
		willAnswer("Let me look at the page.");
		willAnswer("{\"status\":\"ok\",\"note\":\"n\",\"item\":{\"text\":\"second\",\"extra\":1}}");

		// when
		Response response = a.extract();

		// then
		assertEquals("200", outcome(response), response.asString());
		assertEquals(Map.of("text", "second"), response.jsonPath().getMap("payload"));
		assertEquals(2, llm.requests().size());
	}

	@Test
	@DisplayName("[content-import/R7-S9] A payload the item validator refuses is an invalid extraction without a retry")
	void aPayloadTheItemValidatorRefusesIsAnInvalidExtraction() {
		// given teacher A
		Scene a = scene("a@example.com");

		// when
		List<String> actual = new ArrayList<>();
		for (String text : List.of("   ", "a".repeat(20001), "a".repeat(20000))) {
			llm.reset();
			willAnswer(theory(text));
			String outcome = outcome(a.extract());
			actual.add(outcome + " after " + llm.requests().size());
		}

		// then
		assertEquals(List.of("422 EXTRACTION_INVALID after 1", "422 EXTRACTION_INVALID after 1", "200 after 1"),
				actual);
	}

	@Test
	@DisplayName("[content-import/R7-S10] An import deleted during the provider call still gives the draft")
	void anImportDeletedDuringTheProviderCallStillGivesTheDraft() {
		// given a held provider call
		Scene a = scene("a@example.com");
		TestClient deleting = a.client().snapshot();
		boolean held;
		Response deleted;
		Response extracted;
		try (HeldProvider provider = new HeldProvider(spiedProvider)) {
			provider.hold(1);

			// when the import is deleted while the call is open
			Future<Response> extract = provider.send(a::extract);
			held = provider.awaitHeld(1);
			deleted = deleting.delete(IMPORTS + "/" + a.importId());
			willAnswer(theory("draft"));
			provider.release();
			extracted = HeldProvider.answerOf(extract);
		}

		// then
		assertTrue(held, "the provider call never started: " + outcome(extracted));
		assertEquals(204, deleted.statusCode());
		assertEquals("200", outcome(extracted), extracted.asString());
		assertEquals("draft", extracted.jsonPath().getString("payload.text"));
		assertEquals(List.of(), importRows());
		assertEquals(0, countRows("items"));
		assertNothingStored();
		assertEquals(List.of(a.teacherId() + " import 10/5"), usage());
	}

	@Test
	@DisplayName("[content-import/R7-S7] An answer outside the read limits or with unclean keys or nested values is invalid")
	void anAnswerOutsideTheReadLimitsOrWithUncleanKeysOrNestedValuesIsInvalid() {
		// given teacher A and answers with a valid status and item text, each with one thing only that rejects it
		Scene a = scene("a@example.com");
		Map<String, String> answers = new LinkedHashMap<>();
		answers.put("control in key", withInItem("\"a\\tb\":1"));
		answers.put("surrogate in key", withInItem("\"a\\ud800b\":1"));
		answers.put("control in nested array", withInItem("\"list\":[[\"a\\tb\"]]"));
		answers.put("control in nested object", withInItem("\"nested\":{\"inner\":\"a\\tb\"}"));
		answers.put("over 1,000,000 characters",
				"{\"status\":\"ok\"," + " ".repeat(1_000_000) + "\"item\":{\"text\":\"x\"}}");
		// the answer and item objects are two levels, so 49 arrays make 51
		answers.put("nesting over 50", withInItem("\"deep\":" + "[".repeat(49) + "]".repeat(49)));
		answers.put("number over 1000 characters", withInItem("\"n\":" + "1".repeat(1001)));

		// when
		Map<String, String> expected = new LinkedHashMap<>();
		Map<String, String> actual = new LinkedHashMap<>();
		answers.forEach((label, answer) -> {
			llm.reset();
			willAnswer(answer);
			willAnswer(answer);
			String outcome = outcome(a.extract());
			expected.put(label, "422 EXTRACTION_INVALID after 2");
			actual.put(label, outcome + " after " + llm.requests().size());
		});
		llm.reset();
		willAnswer(withInItem("\"note\":\"a\\nb\",\"list\":[\"a\",[\"b\"]],\"nested\":{\"inner\":\"c\\r\\nd\"}"));
		String clean = outcome(a.extract());

		// then
		assertEquals(expected, actual);
		assertEquals("200", clean);
		assertEquals(1, llm.requests().size());
	}

	/** An accepted theory answer with one more property in {@code item}. */
	private static String withInItem(String property) {
		return "{\"status\":\"ok\",\"item\":{\"text\":\"x\"," + property + "}}";
	}
}
