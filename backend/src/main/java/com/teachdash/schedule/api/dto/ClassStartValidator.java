package com.teachdash.schedule.api.dto;

import com.teachdash.schedule.domain.StrictInstant;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class ClassStartValidator implements ConstraintValidator<ClassStart, String> {

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		// A blank value is refused here too: what @NotBlank counts as blank is narrower than other checks.
		return value == null || StrictInstant.parseStart(value).isPresent();
	}
}
