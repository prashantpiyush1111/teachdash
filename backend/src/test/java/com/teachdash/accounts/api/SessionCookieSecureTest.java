package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** accounts R24-S2 and R24-S3, with the property unset (the default). R24-S1 is in SessionCookieSecureEnabledTest. */
class SessionCookieSecureTest extends SessionCookieApiTest {

	@Test
	@DisplayName("[accounts/R24-S2] With the property unset a plain request gets no Secure flag")
	void withThePropertyUnsetAPlainRequestGetsNoSecureFlag() {
		// given the property is unset (the default) and a teacher account (created by the helper)

		// when a plain http request without X-Forwarded-Proto obtains the XSRF-TOKEN cookie and the teacher logs in
		List<String> setCookies = sessionAndCsrfSetCookies(null);

		// then neither the XSRF-TOKEN nor the SESSION Set-Cookie header has Secure
		assertTrue(hasCookie(setCookies, "XSRF-TOKEN"), setCookies.toString());
		assertTrue(hasCookie(setCookies, "SESSION"), setCookies.toString());
		for (String setCookie : setCookies) {
			assertFalse(isSecure(setCookie), "Secure: " + setCookie);
		}
	}

	@Test
	@DisplayName("[accounts/R24-S3] With the property unset a proxied https request keeps Secure")
	void withThePropertyUnsetAProxiedHttpsRequestKeepsSecure() {
		// given the property is unset and a teacher account (created by the helper)

		// when a request with X-Forwarded-Proto: https obtains the XSRF-TOKEN cookie and the teacher logs in
		List<String> setCookies = sessionAndCsrfSetCookies("https");

		// then the XSRF-TOKEN and SESSION Set-Cookie headers both have Secure
		assertTrue(hasCookie(setCookies, "XSRF-TOKEN"), setCookies.toString());
		assertTrue(hasCookie(setCookies, "SESSION"), setCookies.toString());
		for (String setCookie : setCookies) {
			assertTrue(isSecure(setCookie), "not Secure: " + setCookie);
		}
	}
}
