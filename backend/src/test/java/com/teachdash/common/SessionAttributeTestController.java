package com.teachdash.common;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;

/** Test-only endpoint that stores a distinctive value in the session. */
@RestController
class SessionAttributeTestController {

	static final String ATTRIBUTE = "zxq";

	static final String VALUE = "ZXQ-bound-value";

	@GetMapping("/api/test-session-attribute")
	void store(HttpServletRequest request) {
		request.getSession().setAttribute(ATTRIBUTE, VALUE);
	}
}
