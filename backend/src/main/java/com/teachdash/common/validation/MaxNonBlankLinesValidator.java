package com.teachdash.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class MaxNonBlankLinesValidator implements ConstraintValidator<MaxNonBlankLines, String> {

	private int max;

	@Override
	public void initialize(MaxNonBlankLines constraint) {
		max = constraint.value();
	}

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		return value == null
				|| TextLines.split(value).stream().filter(line -> !TextLines.isBlank(line)).count() <= max;
	}
}
