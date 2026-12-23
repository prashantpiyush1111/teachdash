package com.teachdash.llm.domain;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "teachdash.llm.usage-cleanup.enabled", havingValue = "true", matchIfMissing = true)
class LlmUsageCleanupJob {

	private final LlmUsageCleanupService service;

	LlmUsageCleanupJob(LlmUsageCleanupService service) {
		this.service = service;
	}

	@Scheduled(cron = "${teachdash.llm.usage-cleanup.cron:0 0 4 * * *}", zone = "UTC")
	void run() {
		service.run();
	}
}
