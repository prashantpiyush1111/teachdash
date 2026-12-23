package com.teachdash.vocabulary.api.dto;

import com.teachdash.common.validation.CanonicalUuid;
import com.teachdash.common.validation.MaxNonBlankLines;
import com.teachdash.common.validation.NotBlankText;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ImportVocabularyRequest(
		@NotBlank @CanonicalUuid String courseId,
		@NotBlankText @Size(max = 60000) @MaxNonBlankLines(300) String text) {

	@Override
	public String toString() {
		return "ImportVocabularyRequest[courseId=" + courseId + "]";
	}
}
