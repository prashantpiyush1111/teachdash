package com.teachdash.imports.support;

import java.util.Map;
import java.util.Optional;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import tools.jackson.databind.JsonNode;

import com.teachdash.imports.domain.extract.ItemExtractor;

/** An extractor with answers for the test-only item type: {@code item.note} becomes the payload's {@code text}. */
@TestConfiguration(proxyBeanMethods = false)
public class TestNoteExtractorConfig {

	@Bean
	ItemExtractor testNoteExtractor() {
		return new NoteExtractor("test-note");
	}

	/** The same extractor under any code, for the start checks. */
	record NoteExtractor(
			String type) implements ItemExtractor {

		@Override
		public boolean hasAnswers() {
			return true;
		}

		@Override
		public String answerSchema() {
			return "{\"note\": \"<text>\"}";
		}

		@Override
		public String promptText() {
			return "Transcribe the region as a note.";
		}

		@Override
		public Optional<Map<String, Object>> payload(JsonNode item) {
			JsonNode note = item.path("note");
			return note.isString() ? Optional.of(Map.of("text", note.asString())) : Optional.empty();
		}
	}
}
