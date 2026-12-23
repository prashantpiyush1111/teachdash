package com.teachdash.imports.domain.extract;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemTypeRegistry;

/** The extractors by item type code. */
// STUB: no check for a duplicate or an unknown code
@Component
public class ItemExtractorRegistry {

	private final Map<String, ItemExtractor> byCode;

	public ItemExtractorRegistry(List<ItemExtractor> extractors, ItemTypeRegistry itemTypes) {
		Map<String, ItemExtractor> map = new HashMap<>();
		extractors.forEach(extractor -> map.put(extractor.type(), extractor));
		this.byCode = Map.copyOf(map);
	}

	public Optional<ItemExtractor> find(String code) {
		return Optional.ofNullable(byCode.get(code));
	}

	public Set<String> codes() {
		return byCode.keySet();
	}
}
