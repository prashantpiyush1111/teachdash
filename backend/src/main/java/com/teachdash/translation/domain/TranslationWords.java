package com.teachdash.translation.domain;

import java.text.Normalizer;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** How a selection, a context and the strings of an item are cleaned, split into words and compared. */
public final class TranslationWords {

	/** Format characters, and the invisible marks that would otherwise count as a word: selectors and U+034F. */
	private static final Pattern INVISIBLE = Pattern
			.compile("[\\p{Cf}\\x{FE00}-\\x{FE0F}\\x{E0100}-\\x{E01EF}\\x{180B}-\\x{180D}\\x{180F}\\x{034F}]");

	private static final Pattern NOT_KEPT = Pattern
			.compile("[^\\p{L}\\p{M}\\p{Nd}\\p{No}\\p{P}\\p{Z}\\p{Sm}\\p{Sc}°№\\s]");

	/** Possessive loops over a character class: a repeated alternation overflows the stack on long input. */
	private static final Pattern WORD = Pattern.compile(
			"[\\p{L}\\p{M}\\p{Nd}]++(?:(?<=[\\p{L}\\p{M}])['’\\-](?=\\p{L})[\\p{L}\\p{M}\\p{Nd}]++)*+");

	private TranslationWords() {
	}

	/**
	 * The value in NFC without invisible characters, and with every other unexpected code point as a space. NFC is applied
	 * again at the end, because a removed character may have stood between a letter and its mark.
	 */
	public static String clean(String value) {
		String composed = Normalizer.normalize(value, Normalizer.Form.NFC);
		String visible = INVISIBLE.matcher(composed).replaceAll("");
		return Normalizer.normalize(NOT_KEPT.matcher(visible).replaceAll(" "), Normalizer.Form.NFC);
	}

	/** The words of a cleaned value, in lower case. */
	public static List<String> of(String cleaned) {
		return WORD.matcher(cleaned)
				.results()
				.map(match -> match.group().toLowerCase(Locale.ROOT))
				.toList();
	}

	public static boolean containsRun(List<String> words, List<String> run) {
		return Collections.indexOfSubList(words, run) >= 0;
	}

	/** Whether all of the part occurs in the words in this order, with anything between. */
	public static boolean containsInOrder(List<String> words, List<String> part) {
		int found = 0;
		for (String word : words) {
			if (found < part.size() && word.equals(part.get(found))) {
				found++;
			}
		}
		return found == part.size();
	}
}
