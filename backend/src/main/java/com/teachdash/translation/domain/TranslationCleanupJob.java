package com.teachdash.translation.domain;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "teachdash.translation.cleanup.enabled", havingValue = "true", matchIfMissing = true)
class TranslationCleanupJob {

	private final TranslationCleanupService service;

	TranslationCleanupJob(TranslationCleanupService service) {
		this.service = service;
	}

	@Scheduled(cron = "${teachdash.translation.cleanup.cron:0 30 4 * * *}", zone = "UTC")
	void run() {
		service.run();
	}
}
