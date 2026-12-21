package com.teachdash.llm;

import java.util.Objects;

public record LlmImage(
		byte[] bytes,
		String mediaType) {

	public LlmImage {
		Objects.requireNonNull(bytes, "bytes");
		Objects.requireNonNull(mediaType, "mediaType");
	}
}
