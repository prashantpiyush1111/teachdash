package com.teachdash.imports.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import com.teachdash.imports.domain.extract.ItemExtractor;

/** An extractor for a code that is no item type. */
@TestConfiguration(proxyBeanMethods = false)
public class UnknownTypeExtractorConfig {

	@Bean
	ItemExtractor unknownTypeExtractor() {
		return new TestNoteExtractorConfig.NoteExtractor("no-such-type");
	}
}
