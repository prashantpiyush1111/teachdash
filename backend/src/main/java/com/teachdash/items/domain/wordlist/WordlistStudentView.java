package com.teachdash.items.domain.wordlist;

import java.util.List;

public record WordlistStudentView(
		String translationLanguage,
		List<Row> words) {

	public record Row(
			String word,
			String translation) {
	}
}
