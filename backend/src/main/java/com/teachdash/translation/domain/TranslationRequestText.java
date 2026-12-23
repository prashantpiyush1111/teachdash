package com.teachdash.translation.domain;

import java.util.ArrayList;
import java.util.List;

import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;

/** The selection and context of a request that passed the body checks: cleaned, and their words. */
record TranslationRequestText(
		String selection,
		String context,
		List<String> selectionWords,
		List<String> contextWords) {

	private static final int MAX_SELECTION_LENGTH = 100;
	private static final int MAX_SELECTION_WORDS = 10;
	private static final int MAX_CONTEXT_LENGTH = 600;
	private static final int MAX_CONTEXT_WORDS = 120;

	private record Field(
			String cleaned,
			List<String> words) {
	}

	/** Throws 400 with the errors of both fields, or for a selection that is not a run of the context words. */
	static TranslationRequestText of(String selection, String context) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		Field selected = check("selection", selection, MAX_SELECTION_LENGTH, MAX_SELECTION_WORDS, errors);
		Field around = check("context", context, MAX_CONTEXT_LENGTH, MAX_CONTEXT_WORDS, errors);
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		if (!TranslationWords.containsRun(around.words(), selected.words())) {
			throw ApiException.fields(List.of(new FieldErrorDetail("selection", FieldErrorCodes.NOT_IN_ITEM)));
		}
		return new TranslationRequestText(selected.cleaned(), around.cleaned(), selected.words(), around.words());
	}

	/** Null after adding the field's error. A value over its length limit is neither cleaned nor split. */
	private static Field check(String name, String value, int maxLength, int maxWords, List<FieldErrorDetail> errors) {
		if (value == null || value.isBlank()) {
			errors.add(new FieldErrorDetail(name, FieldErrorCodes.REQUIRED));
			return null;
		}
		if (value.length() > maxLength) {
			errors.add(new FieldErrorDetail(name, FieldErrorCodes.TOO_LONG));
			return null;
		}
		String cleaned = TranslationWords.clean(value);
		List<String> words = TranslationWords.of(cleaned);
		if (words.size() > maxWords || words.isEmpty()) {
			errors.add(new FieldErrorDetail(name,
					words.isEmpty() ? FieldErrorCodes.TOO_SHORT : FieldErrorCodes.TOO_LONG));
			return null;
		}
		return new Field(cleaned, words);
	}

	/** No text: it must not reach a log. */
	@Override
	public String toString() {
		return "TranslationRequestText[" + selectionWords.size() + " of " + contextWords.size() + " words]";
	}
}
