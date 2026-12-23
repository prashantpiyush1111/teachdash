package com.teachdash.vocabulary.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.validation.TextLines;

/** Reads a pasted text: one "word - translation" entry per line. Blank lines count for the line numbers only. */
final class ImportLines {

	/** A hyphen, en dash or em dash with white space on both sides. */
	private static final Pattern SPACED_DASH = Pattern
			.compile("\\p{IsWhite_Space}[-\u2013\u2014]\\p{IsWhite_Space}");

	private static final int MAX_WORD = 200;
	private static final int MAX_TRANSLATION = 500;

	record Candidate(
			int line,
			String word,
			String translation) {

		@Override
		public String toString() {
			return "Candidate[line=" + line + "]";
		}
	}

	/** Both lists are in line order. */
	record Parsed(
			List<Candidate> candidates,
			List<VocabularyImportService.RejectedLine> rejected) {
	}

	private ImportLines() {
	}

	static Parsed parse(String text) {
		List<Candidate> candidates = new ArrayList<>();
		List<VocabularyImportService.RejectedLine> rejected = new ArrayList<>();
		List<String> lines = TextLines.split(text);
		for (int i = 0; i < lines.size(); i++) {
			if (!TextLines.isBlank(lines.get(i))) {
				parseLine(i + 1, lines.get(i), candidates, rejected);
			}
		}
		return new Parsed(candidates, rejected);
	}

	/** The separator is looked for before the trim; a line is rejected once, for the word first. */
	private static void parseLine(int number, String line, List<Candidate> candidates,
			List<VocabularyImportService.RejectedLine> rejected) {
		int start = line.indexOf('\t');
		int end = start + 1;
		if (start < 0) {
			Matcher dash = SPACED_DASH.matcher(line);
			if (!dash.find()) {
				rejected.add(new VocabularyImportService.RejectedLine(number, "line", FieldErrorCodes.INVALID_FORMAT));
				return;
			}
			start = dash.start();
			end = dash.end();
		}
		String word = TextLines.trim(line.substring(0, start));
		String translation = TextLines.trim(line.substring(end));
		String wordError = lengthError(word, MAX_WORD);
		String translationError = lengthError(translation, MAX_TRANSLATION);
		if (wordError != null) {
			rejected.add(new VocabularyImportService.RejectedLine(number, "text", wordError));
		}
		else if (translationError != null) {
			rejected.add(new VocabularyImportService.RejectedLine(number, "translation", translationError));
		}
		else {
			candidates.add(new Candidate(number, word, translation));
		}
	}

	private static String lengthError(String part, int max) {
		if (part.isEmpty()) {
			return FieldErrorCodes.REQUIRED;
		}
		return part.length() > max ? FieldErrorCodes.TOO_LONG : null;
	}
}
