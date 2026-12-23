package com.teachdash.llm.api;

import java.util.UUID;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.llm.api.dto.LlmUsageResponse;
import com.teachdash.llm.domain.LlmUsageService;

/** The caller's own LLM usage of today; any signed-in role. */
@RestController
class LlmUsageController {

	private final LlmUsageService usage;

	LlmUsageController(LlmUsageService usage) {
		this.usage = usage;
	}

	@GetMapping("/api/llm/usage")
	LlmUsageResponse usage(Authentication authentication) {
		LlmUsageService.UsageToday today = usage.today(UUID.fromString(authentication.getName()));
		return new LlmUsageResponse(today.day(), today.usedTokens(), today.limitTokens());
	}
}
