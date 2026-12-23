package com.teachdash.llm.api;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.common.ApiException;
import com.teachdash.llm.api.dto.LlmUsageResponse;

/** STUB: not implemented. */
@RestController
class LlmUsageController {

	@GetMapping("/api/llm/usage")
	LlmUsageResponse usage(Authentication authentication) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
