package com.teachdash.imports.api.dto;

import com.teachdash.common.validation.CanonicalUuid;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** The region of a page to turn into a draft item of the type. */
public record ExtractRequest(
		@NotBlank @CanonicalUuid String courseId,
		@NotNull @Valid CropRequest.Rect rect,
		@NotBlank String type) {

	/** Without the values: the web layer may log this, and the rectangle and an unchecked type are not to be logged. */
	@Override
	public String toString() {
		return "ExtractRequest";
	}
}
