package com.teachdash.items.domain.wordlist;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

// STUB: pass 1 registers the type; pass 2 implements studentView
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
		throw new UnsupportedOperationException("STUB");
	}
}
