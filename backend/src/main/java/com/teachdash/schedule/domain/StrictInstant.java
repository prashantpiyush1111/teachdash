package com.teachdash.schedule.domain;

import static java.time.temporal.ChronoField.DAY_OF_MONTH;
import static java.time.temporal.ChronoField.HOUR_OF_DAY;
import static java.time.temporal.ChronoField.MINUTE_OF_HOUR;
import static java.time.temporal.ChronoField.MONTH_OF_YEAR;
import static java.time.temporal.ChronoField.NANO_OF_SECOND;
import static java.time.temporal.ChronoField.SECOND_OF_MINUTE;
import static java.time.temporal.ChronoField.YEAR;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/** The one accepted instant form, {@code YYYY-MM-DDThh:mm:ss[.1-9 digits]Z}, cut to milliseconds. */
public final class StrictInstant {

	// Fixed widths: no sign and no fifth year digit. STRICT refuses 24:00 and a 60th second.
	private static final DateTimeFormatter FORMAT = new DateTimeFormatterBuilder()
			.appendValue(YEAR, 4)
			.appendLiteral('-')
			.appendValue(MONTH_OF_YEAR, 2)
			.appendLiteral('-')
			.appendValue(DAY_OF_MONTH, 2)
			.appendLiteral('T')
			.appendValue(HOUR_OF_DAY, 2)
			.appendLiteral(':')
			.appendValue(MINUTE_OF_HOUR, 2)
			.appendLiteral(':')
			.appendValue(SECOND_OF_MINUTE, 2)
			.optionalStart()
			.appendFraction(NANO_OF_SECOND, 1, 9, true)
			.optionalEnd()
			.appendLiteral('Z')
			.toFormatter()
			.withResolverStyle(ResolverStyle.STRICT);

	// The range end is exclusive, so a class in year 9999 could never be listed.
	private static final int LAST_START_YEAR = 9998;

	private static final int LAST_BOUND_YEAR = 9999;

	private StrictInstant() {
	}

	/** The start of a class: years 0001 to 9998. */
	public static Optional<Instant> parseStart(String text) {
		return parse(text, LAST_START_YEAR);
	}

	/** A bound of a list range: years 0001 to 9999. */
	public static Optional<Instant> parseBound(String text) {
		return parse(text, LAST_BOUND_YEAR);
	}

	private static Optional<Instant> parse(String text, int lastYear) {
		try {
			LocalDateTime parsed = LocalDateTime.parse(text, FORMAT);
			if (parsed.getYear() < 1 || parsed.getYear() > lastYear) {
				return Optional.empty();
			}
			return Optional.of(parsed.toInstant(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS));
		}
		catch (DateTimeException e) {
			return Optional.empty();
		}
	}
}
