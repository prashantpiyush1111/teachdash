package com.teachdash.common.validation;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Lines and white space of a pasted text. A line ends with {@code \n} or {@code \r\n}; white space is Unicode
 * White_Space, so a no-break space counts.
 */
public final class TextLines {

	private static final Pattern LINE_BREAK = Pattern.compile("\r?\n");
	private static final Pattern WHITE_SPACE = Pattern.compile("\\p{IsWhite_Space}");

	private TextLines() {
	}

	/** All lines, blank ones included, so that the index gives the line number. */
	public static List<String> split(String text) {
		return List.of(LINE_BREAK.split(text, -1));
	}

	public static boolean isBlank(String text) {
		return trim(text).isEmpty();
	}

	/** A loop, not a regex for the trailing run, which backtracks on long runs inside a line. */
	public static String trim(String text) {
		int start = 0;
		int end = text.length();
		while (start < end && isWhiteSpace(text, start)) {
			start++;
		}
		while (end > start && isWhiteSpace(text, end - 1)) {
			end--;
		}
		return text.substring(start, end);
	}

	private static boolean isWhiteSpace(String text, int index) {
		return WHITE_SPACE.matcher(text).region(index, index + 1).matches();
	}
}
