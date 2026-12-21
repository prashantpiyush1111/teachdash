package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.LogCapture;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** accounts R25. A unique index on the stored value makes the second session's attribute insert fail. */
class SessionInsertFailureLogTest extends ApiTest {

	private static final String PATH = "/api/test-session-attribute";

	@Test
	@DisplayName("[accounts/R25-S1] A failed session attributes batch insert leaves the value out of the log")
	void aFailedSessionAttributesBatchInsertLeavesTheValueOutOfTheLog() {
		// given a stored session attribute holding "ZXQ-bound-value" and a constraint that rejects a second one
		createTeacher("first@example.com", "teacher-pass-1");
		createTeacher("second@example.com", "teacher-pass-1");
		loggedInAs("first@example.com").get(PATH).then().statusCode(200);
		TestClient second = loggedInAs("second@example.com");
		jdbc.sql("""
				create unique index zxq_attribute_value on spring_session_attributes
				(encode(attribute_bytes, 'escape')) where attribute_name = 'zxq'
				""").update();
		try {
			// when a request stores that attribute in another session and the batch insert fails on the constraint
			Response response;
			String logged;
			String filterEvent;
			try (LogCapture logs = new LogCapture()) {
				response = second.get(PATH);
				logged = logs.text();
				filterEvent = logs.errorText("LastResortErrorFilter");
			}

			// then the request ends in an error response
			assertEquals(500, response.statusCode(), response.asString());
			assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"), response.asString());
			// and the log holds the ERROR event of LastResortErrorFilter for the failure
			assertFalse(filterEvent.isBlank(), "no ERROR event of LastResortErrorFilter: " + logged);
			assertTrue(filterEvent.contains("zxq_attribute_value"), filterEvent);
			// and the log text does not contain the bound value
			assertFalse(filterEvent.contains("ZXQ-bound-value"), filterEvent);
			assertFalse(logged.contains("ZXQ-bound-value"), logged);
		}
		finally {
			jdbc.sql("drop index if exists zxq_attribute_value").update();
		}
	}
}
