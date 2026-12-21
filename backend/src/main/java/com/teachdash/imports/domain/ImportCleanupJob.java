package com.teachdash.imports.domain;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "teachdash.import.cleanup.enabled", havingValue = "true", matchIfMissing = true)
class ImportCleanupJob {

	private final ImportCleanupService service;

	ImportCleanupJob(ImportCleanupService service) {
		this.service = service;
	}

	@Scheduled(cron = "${teachdash.import.cleanup.cron:0 30 3 * * *}", zone = "UTC")
	void run() {
		service.run();
	}
}
