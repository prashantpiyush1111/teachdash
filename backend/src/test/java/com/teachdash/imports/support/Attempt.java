package com.teachdash.imports.support;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.concurrent.Callable;

import com.teachdash.common.ApiException;

/**
 * What a direct call of a bean gave: its value or what it threw. Kept for the THEN step, so that a failing call does
 * not end the test at its WHEN step.
 */
public record Attempt<T>(
		T value,
		Throwable error) {

	public static <T> Attempt<T> of(Callable<T> call) {
		try {
			return new Attempt<>(call.call(), null);
		}
		catch (Throwable e) {
			return new Attempt<>(null, e);
		}
	}

	/** The value of a call that must have returned. */
	public T returned() {
		assertNull(error, () -> "the call failed: " + error);
		return value;
	}

	/** The error of a call that must have been refused with this code. */
	public ApiException refusedWith(String code) {
		ApiException refusal = assertInstanceOf(ApiException.class, error, () -> "expected " + code + ", got " + error);
		assertEquals(code, refusal.code());
		return refusal;
	}
}
