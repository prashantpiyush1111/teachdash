package com.teachdash.imports.api.dto;

import java.util.ArrayList;
import java.util.List;

import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.imports.domain.CropRect;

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

		/** The page edge, with room for the rounding of a sum of fractions. */
		private static final double MAX_EDGE = 1 + 1e-9;

		/** The rule over two fields, checked by hand: class-level constraints are not supported. */
		public CropRect toCropRect() {
			List<FieldErrorDetail> outside = new ArrayList<>();
			if (x + width > MAX_EDGE) {
				outside.add(new FieldErrorDetail("rect.width", FieldErrorCodes.INVALID_FORMAT));
			}
			if (y + height > MAX_EDGE) {
				outside.add(new FieldErrorDetail("rect.height", FieldErrorCodes.INVALID_FORMAT));
			}
			if (!outside.isEmpty()) {
				throw ApiException.fields(outside);
			}
			return new CropRect(x, y, width, height);
		}
	}
}
