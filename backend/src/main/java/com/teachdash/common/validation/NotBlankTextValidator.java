package com.teachdash.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class NotBlankTextValidator implements ConstraintValidator<NotBlankText, String> {

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		return value != null && !TextLines.isBlank(value);
	}
}
