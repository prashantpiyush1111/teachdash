package com.teachdash.imports.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/** The rectangle of a page to crop, in fractions of its width and height. */
public record CropRequest(
		@NotNull @Valid Rect rect) {

	public record Rect(
			@NotNull @DecimalMin("0") @DecimalMax("1") Double x,
			@NotNull @DecimalMin("0") @DecimalMax("1") Double y,
			@NotNull @DecimalMin(value = "0", inclusive = false) @DecimalMax("1") Double width,
			@NotNull @DecimalMin(value = "0", inclusive = false) @DecimalMax("1") Double height) {
	}
}
