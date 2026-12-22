package com.teachdash.items.domain.wordlist;

import java.util.List;

// STUB: pass 1; pass 2 checks the shape
public record WordlistStudentView(
		String translationLanguage,
		List<Row> words) {

	public record Row(
			String word,
			String translation) {
	}
}
