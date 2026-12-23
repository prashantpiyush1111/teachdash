package com.teachdash.llm.domain;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;

/** Deletes usage rows older than 90 days. STUB: not implemented. */
@Service
public class LlmUsageCleanupService {

	public void run() {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
