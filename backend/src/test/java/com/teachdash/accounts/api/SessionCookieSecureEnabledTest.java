package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

/** accounts R24-S1. Own context with the property set; the other R24 scenarios run with it unset. */
@TestPropertySource(properties = "server.servlet.session.cookie.secure=true")
class SessionCookieSecureEnabledTest extends SessionCookieApiTest {

	@Test
	@DisplayName("[accounts/R24-S1] The property true makes both cookies Secure on a plain request")
	void thePropertyTrueMakesBothCookiesSecureOnAPlainRequest() {
		// given the property is true and a teacher account (set by this class and the test)

		// when a plain http request without X-Forwarded-Proto obtains the XSRF-TOKEN cookie and the teacher logs in
		List<String> setCookies = sessionAndCsrfSetCookies(null);

		// then every XSRF-TOKEN and SESSION Set-Cookie header has Secure, including the XSRF-TOKEN rotated by login
		assertTrue(hasCookie(setCookies, "XSRF-TOKEN"), setCookies.toString());
		assertTrue(hasCookie(setCookies, "SESSION"), setCookies.toString());
		for (String setCookie : setCookies) {
			assertTrue(isSecure(setCookie), "not Secure: " + setCookie);
		}
	}
}
