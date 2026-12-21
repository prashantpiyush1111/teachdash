package com.teachdash.imports.domain;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The retention of imports and the grace of the orphan sweep; values below the minimum stop the start. */
@ConfigurationProperties("teachdash.import")
public record ImportCleanupProperties(
		@DefaultValue("14d") Duration retention,
		@DefaultValue Cleanup cleanup) {

	private static final Duration MINIMUM_RETENTION = Duration.ofDays(1);

	private static final Duration MINIMUM_GRACE = Duration.ofHours(1);

	public ImportCleanupProperties {
		if (retention == null || retention.compareTo(MINIMUM_RETENTION) < 0) {
			throw new IllegalArgumentException(
					"teachdash.import.retention must be at least 1 day, got " + retention);
		}
	}

	public Duration grace() {
		return cleanup.grace();
	}

	/** The nested {@code teachdash.import.cleanup} settings. */
	public record Cleanup(
			@DefaultValue("1d") Duration grace) {

		public Cleanup {
			if (grace == null || grace.compareTo(MINIMUM_GRACE) < 0) {
				throw new IllegalArgumentException(
						"teachdash.import.cleanup.grace must be at least 1 hour, got " + grace);
			}
		}
	}
}
