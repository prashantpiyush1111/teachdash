package com.teachdash.accounts.api;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import com.teachdash.support.ApiTest;

import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;

/** Shared steps of the session cookie tests: a plain request, then a login with the cookie it set. */
abstract class SessionCookieApiTest extends ApiTest {

	/** The SESSION and XSRF-TOKEN Set-Cookie headers of an anonymous request and of the login that follows. */
	protected List<String> sessionAndCsrfSetCookies(String forwardedProto) {
		createTeacher("teacher@example.com", "teacher-pass-1");
		Response anonymous = request(forwardedProto).get("/api/me");
		String token = anonymous.getDetailedCookie("XSRF-TOKEN").getValue();
		Response login = request(forwardedProto)
				.contentType("application/json")
				.cookie("XSRF-TOKEN", token)
				.header("X-XSRF-TOKEN", token)
				.body(Map.of("email", "teacher@example.com", "password", "teacher-pass-1"))
				.post("/api/auth/login");
		assertEquals(200, login.statusCode(), login.asString());
		assertTrue(
				login.headers().getValues("Set-Cookie").stream().anyMatch(header -> header.startsWith("XSRF-TOKEN=")),
				"login did not rotate the XSRF-TOKEN cookie");
		List<String> setCookies = new ArrayList<>(anonymous.headers().getValues("Set-Cookie"));
		setCookies.addAll(login.headers().getValues("Set-Cookie"));
		return setCookies.stream()
				.filter(header -> header.startsWith("SESSION=") || header.startsWith("XSRF-TOKEN="))
				.toList();
	}

	protected static boolean isSecure(String setCookie) {
		return Arrays.stream(setCookie.split(";")).anyMatch(part -> part.trim().equalsIgnoreCase("Secure"));
	}

	protected static boolean hasCookie(List<String> setCookies, String name) {
		return setCookies.stream().anyMatch(header -> header.startsWith(name + "="));
	}

	private RequestSpecification request(String forwardedProto) {
		RequestSpecification spec = given().port(port);
		return forwardedProto == null ? spec : spec.header("X-Forwarded-Proto", forwardedProto);
	}
}
