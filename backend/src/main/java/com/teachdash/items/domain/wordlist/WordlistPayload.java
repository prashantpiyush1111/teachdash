package com.teachdash.items.domain.wordlist;

import java.util.List;

// STUB: pass 1; pass 2 adds the validation annotations
public record WordlistPayload(
		String translationLanguage,
		List<WordlistWord> words) {
}
