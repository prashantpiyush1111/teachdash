package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.imports.api.dto.CropRequest;
import com.teachdash.imports.api.dto.ExtractRequest;
import com.teachdash.imports.api.dto.ExtractResponse;
import com.teachdash.imports.domain.extract.ExtractionAnswer;

/** content-import R8: what a logged value of an extraction leaves out. */
class ImportExtractToStringTest {

	@Test
	@DisplayName("[content-import/R8-S7] The text form of a request, a response and an answer holds no content")
	void theTextFormOfARequestAResponseAndAnAnswerHoldsNoContent() {
		// given a request, a response and an answer with marked values
		String course = "0f8fad5b-d9cb-469f-a165-70867728950e";
		var request = new ExtractRequest(course,
				new CropRequest.Rect(0.1234567, 0.2345671, 0.3456712, 0.4567123), "marked-type");
		Map<String, Object> payload = Map.of("text", "Glacier Marmot page text");
		var response = new ExtractResponse("theory", payload, null);
		var answer = new ExtractionAnswer(ExtractionAnswer.Status.OK, null, payload);

		// when
		String requestText = request.toString();
		String responseText = response.toString();
		String answerText = answer.toString();

		// then
		for (String marked : List.of(course, "0.1234567", "0.2345671", "0.3456712", "0.4567123", "marked-type")) {
			assertFalse(requestText.contains(marked), requestText);
		}
		assertFalse(responseText.contains("Glacier Marmot"), responseText);
		assertFalse(answerText.contains("Glacier Marmot"), answerText);
	}
}
