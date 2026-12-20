package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.support.TestClient;

/** R22-S10: an address the mail queue cannot take changes nothing. */
class AdminEmailCorrectionUndeliverableTest extends EmailCorrectionTest {

	@Test
	@DisplayName("[accounts/R22-S10] An address the mail queue cannot take changes nothing")
	void anAddressTheMailQueueCannotTakeChangesNothing() {
		// given smtp mode, a logged-in admin and a teacher with no password and an unused set-password link
		TestClient admin = loggedInAdmin();
		UUID adminId = idOf("admin@example.com");
		String email = address("anna.r22s10");
		UUID teacher = accountWithoutPassword("TEACHER", email, "en");
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email to an address with a quoted local part that contains a comma
		var response = correct(admin, "/api/admin/teachers/" + teacher + "/email", quotedAddress("c,d"));
		worker.runDue();

		// then the response is 422 with code EMAIL_NOT_DELIVERABLE
		response.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(teacher, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
		assertEquals(0, sender.calls());
	}
}
