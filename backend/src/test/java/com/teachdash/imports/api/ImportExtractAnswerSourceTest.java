package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;

import com.teachdash.imports.support.ImportExtractApiTest;
import com.teachdash.imports.support.TestNoteExtractorConfig;

import io.restassured.response.Response;

/** content-import R7-S4: a type with answers, through the test-only extractor. */
@Import(TestNoteExtractorConfig.class)
class ImportExtractAnswerSourceTest extends ImportExtractApiTest {

	private static String note(String note, String answerSource) {
		return answer(Map.of("note", note), answerSource);
	}

	/** The outcome, the answerSource, the payload and the number of provider requests of one extraction. */
	private String extract(Scene a, String... answers) {
		llm.reset();
		for (String answer : answers) {
			willAnswer(answer);
		}
		Response response = a.client().post(a.path(), extractBody(a.course(), FULL, "test-note"));
		String result = outcome(response);
		if (response.statusCode() == 200) {
			result += " " + response.jsonPath().getString("answerSource") + " "
					+ response.jsonPath().getMap("payload");
		}
		return result + " after " + llm.requests().size();
	}

	@Test
	@DisplayName("[content-import/R7-S4] A type with answers says where the answers come from")
	void aTypeWithAnswersSaysWhereTheAnswersComeFrom() {
		// given a test-only extractor with answers and teacher A
		Scene a = scene("a@example.com");

		// when
		List<String> actual = new ArrayList<>();
		actual.add(extract(a, note("one", "page")));
		actual.add(extract(a, note("two", "suggested")));
		actual.add(extract(a, note("three", null), note("four", "page")));
		actual.add(extract(a, note("five", "guessed"), note("five", "guessed")));

		// then
		assertEquals(List.of(
				"200 page {text=one} after 1",
				"200 suggested {text=two} after 1",
				"200 page {text=four} after 2",
				"422 EXTRACTION_INVALID after 2"), actual);
	}
}
