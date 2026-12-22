package com.teachdash.items.domain.wordlist;

import java.util.List;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class WordlistItemType implements ItemType<WordlistPayload> {

	@Override
	public String code() {
		return "wordlist";
	}

	@Override
	public Class<WordlistPayload> payloadClass() {
		return WordlistPayload.class;
	}

	@Override
	public Object studentView(WordlistPayload payload) {
		if (payload == null || payload.translationLanguage() == null || payload.words() == null) {
			throw corrupt();
		}
		List<WordlistStudentView.Row> rows = payload.words().stream().map(w -> {
			if (w == null || w.word() == null || w.translation() == null) {
				throw corrupt();
			}
			return new WordlistStudentView.Row(w.word(), w.translation());
		}).toList();
		return new WordlistStudentView(payload.translationLanguage(), rows);
	}

	private static IllegalStateException corrupt() {
		return new IllegalStateException("Corrupt wordlist payload");
	}
}
