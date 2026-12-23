package com.teachdash.schedule.api.dto;

import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** The start of a class in the strict instant form. Null is valid; {@code @NotBlank} reports it. */
@Documented
@Constraint(validatedBy = ClassStartValidator.class)
@Target({ FIELD, PARAMETER, RECORD_COMPONENT })
@Retention(RUNTIME)
public @interface ClassStart {

	String message() default "not a UTC instant";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};
}
