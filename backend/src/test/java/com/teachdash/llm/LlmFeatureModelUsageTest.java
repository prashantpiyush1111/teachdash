package com.teachdash.llm;

import static com.teachdash.llm.support.LlmTestData.properties;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.llm.support.LlmUsageTestBase;

/** llm R7-S2: the model of a usage row. */
class LlmFeatureModelUsageTest extends LlmUsageTestBase {

	@Test
	@DisplayName("[llm/R7-S2] The usage row holds the model of the call's feature")
	void theUsageRowHoldsTheModelOfItsFeature() {
		// given
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		LlmProperties properties = properties("http://127.0.0.1:1", "test-model", "test-key", "max_tokens",
				"fast-model", "vision-model");
		MeteredLlmClient metered = metered(request -> new LlmResponse("Hello", 10, 2), properties, usageService);

		// when
		List<Outcome> outcomes = List.of("translation", "import", "grading")
				.stream()
				.map(feature -> call(metered, requestFor(teacherA, feature, null)))
				.toList();

		// then
		outcomes.forEach(Outcome::expectResponse);
		assertEquals(3, usageRows().size());
		assertEquals(
				Map.of("translation", "fast-model", "import", "vision-model", "grading", "test-model"),
				usageRows().stream().collect(Collectors.toMap(UsageRow::feature, UsageRow::model)));
	}
}
