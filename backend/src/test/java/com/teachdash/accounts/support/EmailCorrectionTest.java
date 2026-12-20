package com.teachdash.accounts.support;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;

/** Helpers of the email-correction scenarios (accounts R22, R23): the new address is posted as `{email}`. */
public abstract class EmailCorrectionTest extends SmtpModeTest {

	protected static final String OLDER_PASSWORD = "older-password-1";

	protected Response correct(TestClient client, String path, String email) {
		return client.post(path, Map.of("email", email));
	}

	protected String quotedAddress(String name) {
		return "\"" + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	protected String emailOf(UUID id) {
		return jdbc.sql("select email from users where id = :id").param("id", id).query(String.class).single();
	}

	protected long unusedTokens(UUID userId) {
		return jdbc.sql("select count(*) from one_time_tokens where user_id = :id and used_at is null")
				.param("id", userId)
				.query(Long.class)
				.single();
	}

	protected void deactivate(UUID id) {
		jdbc.sql("update users set active = false where id = :id").param("id", id).update();
	}

	/** An account with no password, with an unused set-password link of the issuer; returns the account id. */
	protected UUID accountWithoutPassword(String role, String email, String language) {
		return createUser(role, "Account", email, null, true, language);
	}

	/** The email is the old one, the older link is the only link and it still sets the password. */
	protected void assertNothingChanged(UUID id, String email, String olderToken) {
		assertEquals(email, emailOf(id));
		assertEquals(1, tokenCount(id));
		assertEquals(1, unusedTokens(id));
		setPassword(SET_PASSWORD_PREFIX + olderToken, OLDER_PASSWORD).then().statusCode(200);
	}

	protected void assertNoMailQueued() {
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	protected static void assertEmailTaken(Response response) {
		response.then().statusCode(409).body("errors",
				equalTo(List.of(Map.of("field", "email", "code", "EMAIL_TAKEN"))));
	}

	protected static void assertNoAddressIn(List<String> lines, String... addresses) {
		for (String line : lines) {
			String lower = line.toLowerCase(Locale.ROOT);
			for (String address : addresses) {
				String local = address.substring(0, address.indexOf('@')).toLowerCase(Locale.ROOT);
				assertFalse(lower.contains(local), line);
			}
		}
	}
}
