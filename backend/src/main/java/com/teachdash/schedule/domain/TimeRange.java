package com.teachdash.schedule.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.AnswerText;

/** The half-open range {@code from <= startsAt < to} of a class list. */
public record TimeRange(
		Instant from,
		Instant to) {

	private static final Duration LONGEST = Duration.ofDays(62);

	/**
	 * Reads the two query parameters, each with every value it was given (null when absent).
	 *
	 * @throws ApiException 400 naming each bad parameter; a bad range is reported at {@code to}
	 */
	public static TimeRange parse(List<String> from, List<String> to) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		Optional<Instant> start = bound("from", from, errors);
		Optional<Instant> end = bound("to", to, errors);
		if (start.isPresent() && end.isPresent() && (!start.get().isBefore(end.get())
				|| Duration.between(start.get(), end.get()).compareTo(LONGEST) > 0)) {
			errors.add(new FieldErrorDetail("to", FieldErrorCodes.INVALID_FORMAT));
		}
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		return new TimeRange(start.orElseThrow(), end.orElseThrow());
	}

	private static Optional<Instant> bound(String name, List<String> values, List<FieldErrorDetail> errors) {
		if (values != null && values.size() > 1) {
			errors.add(new FieldErrorDetail(name, FieldErrorCodes.INVALID_FORMAT));
			return Optional.empty();
		}
		if (values == null || values.isEmpty() || AnswerText.isBlank(values.getFirst())) {
			errors.add(new FieldErrorDetail(name, FieldErrorCodes.REQUIRED));
			return Optional.empty();
		}
		Optional<Instant> parsed = StrictInstant.parseBound(values.getFirst());
		if (parsed.isEmpty()) {
			errors.add(new FieldErrorDetail(name, FieldErrorCodes.INVALID_FORMAT));
		}
		return parsed;
	}
}
