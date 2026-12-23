package com.teachdash.vocabulary.domain;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.Collectors;

import com.teachdash.items.domain.normalise.CourseNormalisation;

/** The translations of one language pair, grouped by what the answer comparison takes to be the same. */
final class TranslationGroups {

	/** The options of a CHOOSE task. */
	private static final int CHOICES = 4;

	private final CourseNormalisation normalisation;
	private final Map<String, List<String>> groups;

	TranslationGroups(List<String> translations, CourseNormalisation normalisation) {
		this.normalisation = normalisation;
		this.groups = translations.stream().collect(Collectors.groupingBy(normalisation::normalise));
	}

	/** Whether there are enough different translations for a CHOOSE task. */
	boolean enoughForChoice() {
		return groups.size() >= CHOICES;
	}

	/** The right translation and one of each of three other random groups, shuffled. */
	List<String> options(String right, Random random) {
		String rightGroup = normalisation.normalise(right);
		List<List<String>> others = new ArrayList<>(groups.entrySet().stream()
				.filter(group -> !group.getKey().equals(rightGroup))
				.map(Map.Entry::getValue)
				.toList());
		Collections.shuffle(others, random);
		List<String> options = new ArrayList<>(CHOICES);
		options.add(right);
		for (List<String> group : others.subList(0, CHOICES - 1)) {
			options.add(group.get(random.nextInt(group.size())));
		}
		Collections.shuffle(options, random);
		return options;
	}

	@Override
	public String toString() {
		return "TranslationGroups[]";
	}
}
