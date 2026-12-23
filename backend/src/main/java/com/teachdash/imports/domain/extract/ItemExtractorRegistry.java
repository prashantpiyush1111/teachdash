package com.teachdash.imports.domain.extract;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemTypeRegistry;

/** The extractors by item type code; a duplicate code or a code that is no item type stops the start. */
@Component
public class ItemExtractorRegistry {

	private final Map<String, ItemExtractor> byCode;

	public ItemExtractorRegistry(List<ItemExtractor> extractors, ItemTypeRegistry itemTypes) {
		Map<String, ItemExtractor> map = new HashMap<>();
		for (ItemExtractor extractor : extractors) {
			String code = extractor.type();
			if (itemTypes.find(code).isEmpty()) {
				throw new IllegalStateException("Item extractor for an unknown item type: " + code);
			}
			if (map.putIfAbsent(code, extractor) != null) {
				throw new IllegalStateException("Duplicate item extractor for type: " + code);
			}
		}
		this.byCode = Map.copyOf(map);
	}

	public Optional<ItemExtractor> find(String code) {
		return Optional.ofNullable(byCode.get(code));
	}

	public Set<String> codes() {
		return byCode.keySet();
	}
}
