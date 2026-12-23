package com.teachdash.translation.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import tools.jackson.databind.JsonNode;

/** The strings of an item whose words may be translated: its title and the texts of its student view. */
final class TranslatableStrings {

	/** Keys whose values are technical, at any depth. */
	private static final Set<String> EXCLUDED = Set.of(
			"url", "provider", "embedId", "videoId", "mode", "type", "translationLanguage");

	private TranslatableStrings() {
	}

	static List<String> of(String title, JsonNode studentView) {
		List<String> strings = new ArrayList<>();
		if (title != null) {
			strings.add(title);
		}
		collect(studentView, strings);
		return strings;
	}

	private static void collect(JsonNode node, List<String> strings) {
		if (node.isString()) {
			strings.add(node.stringValue());
		}
		else if (node.isObject()) {
			node.properties().stream()
					.filter(property -> !EXCLUDED.contains(property.getKey()))
					.forEach(property -> collect(property.getValue(), strings));
		}
		else if (node.isArray()) {
			node.forEach(element -> collect(element, strings));
		}
	}
}
