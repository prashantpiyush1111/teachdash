package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.support.TestClient;

/** R22 (S15, S16): the pending mails to the old address when the admin corrects a teacher's email in smtp mode. */
class AdminEmailCorrectionPendingMailTest extends EmailCorrectionTest {

	private static String path(Object id) {
		return "/api/admin/teachers/" + id + "/email";
	}

	@Test
	@DisplayName("[accounts/R22-S15] A mail to the old address that waits for a retry is never sent")
	void aMailToTheOldAddressThatWaitsForARetryIsNeverSent() {
		// given smtp mode, a logged-in admin, a teacher created by the admin with no password whose set-password mail
		// failed once with a temporary error, so it is queued with a later retry time
		TestClient admin = loggedInAdmin();
		String oldEmail = address("old.r22s15");
		String upperOldEmail = oldEmail.toUpperCase();
		String newEmail = address("new.r22s15");
		String otherEmail = address("other.r22s15");
		sender.failTemporarily(oldEmail, 1);
		admin.post("/api/admin/teachers", teacherBody(oldEmail, "en")).then().statusCode(201);
		UUID teacher = idOf(oldEmail);
		worker.runDue();
		assertEquals(1, jobsFor(oldEmail).size());
		// and a second pending mail to the old address in another case, and a pending mail of another account
		enqueueHello(upperOldEmail);
		enqueueHello(otherEmail);

		// when the admin corrects the email, the clock is moved past the retry delay and the worker runs due jobs
		var response = correct(admin, path(teacher), newEmail);
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then the correction is 200
		response.then().statusCode(200);
		// and no mail goes to the old address in any case
		assertTrue(sender.sentTo(oldEmail).isEmpty());
		assertTrue(sender.sentTo(upperOldEmail).isEmpty());
		assertEquals(1, sender.callsTo(oldEmail));
		assertEquals(0, sender.callsTo(upperOldEmail));
		// and exactly one set-password mail goes to the new address
		assertEquals(1, sender.sentTo(newEmail).size());
		assertTrue(linkOfMail(newEmail, 0).startsWith(SET_PASSWORD_PREFIX));
		// and the mail of the other account is still sent to its address
		assertEquals(1, sender.sentTo(otherEmail).size());
		// and no mail.send job for the old address is left
		assertTrue(
				mailJobs().stream().noneMatch(job -> oldEmail.equalsIgnoreCase(job.payload().path("to").asString())));
		assertTrue(jobsFor(oldEmail).isEmpty());
		assertTrue(jobsFor(upperOldEmail).isEmpty());
	}

	@Test
	@DisplayName("[accounts/R22-S16] A throttled correction keeps the pending mail to the old address")
	void aThrottledCorrectionKeepsThePendingMailToTheOldAddress() {
		// given smtp mode, a logged-in admin, a teacher with no password and a pending set-password mail to its
		// address, and a new address that has already used its 5 mails of the hour
		TestClient admin = loggedInAdmin();
		String oldEmail = address("old.r22s16");
		String newEmail = address("new.r22s16");
		useUpTheThrottle(newEmail);
		worker.runDue();
		sender.reset();
		admin.post("/api/admin/teachers", teacherBody(oldEmail, "en")).then().statusCode(201);
		UUID teacher = idOf(oldEmail);
		int pending = jobsFor(oldEmail).size();

		// when the admin corrects the email to that address, and then the worker runs due jobs
		var response = correct(admin, path(teacher), newEmail);
		int queuedAfter = jobsFor(oldEmail).size();
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After header
		assertMailThrottled(response);
		// and the email is unchanged
		assertEquals(oldEmail, emailOf(teacher));
		// and the pending mail to the old address is still queued and is sent to it when the worker runs
		assertEquals(1, pending);
		assertEquals(pending, queuedAfter);
		assertEquals(pending, sender.sentTo(oldEmail).size());
	}
}
