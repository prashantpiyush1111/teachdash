package com.teachdash.imports.domain.extract;

import java.util.Map;

/**
 * An accepted answer of the model. {@code payload} is set for {@link Status#OK} only; {@code answerSource} is set for
 * {@code OK} of a type with answers only.
 */
public record ExtractionAnswer(
		Status status,
		String answerSource,
		Map<String, Object> payload) {

	public enum Status {
		OK, EMPTY, OTHER_TYPE
	}

	/** Without the payload, which is page content. */
	@Override
	public String toString() {
		return "ExtractionAnswer[status=" + status + ", answerSource=" + answerSource + "]";
	}
}
