package com.teachdash.imports.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import com.teachdash.imports.domain.extract.ItemExtractor;

/** A second extractor for theory. */
@TestConfiguration(proxyBeanMethods = false)
public class DuplicateTheoryExtractorConfig {

	@Bean
	ItemExtractor secondTheoryExtractor() {
		return new TestNoteExtractorConfig.NoteExtractor("theory");
	}
}
