package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.support.TestClient;

/** accounts R23 (S19, S20): the pending mails to the old address when a teacher corrects a student's email. */
class StudentEmailCorrectionPendingMailTest extends EmailCorrectionTest {

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private static String path(Object id) {
		return "/api/teacher/students/" + id + "/email";
	}

	@Test
	@DisplayName("[accounts/R23-S19] A mail to the old address that waits for a retry is never sent")
	void aMailToTheOldAddressThatWaitsForARetryIsNeverSent() {
		// given smtp mode, a logged-in teacher A, a student registered by teacher A with no password whose
		// set-password mail failed once with a temporary error, so it is queued with a later retry time
		TestClient teacher = teacher();
		String oldEmail = address("old.r23s19");
		String upperOldEmail = oldEmail.toUpperCase();
		String newEmail = address("new.r23s19");
		String otherEmail = address("other.r23s19");
		sender.failTemporarily(oldEmail, 1);
		teacher.post("/api/teacher/students", teacherBody(oldEmail, "en")).then().statusCode(201);
		UUID student = idOf(oldEmail);
		worker.runDue();
		assertEquals(1, jobsFor(oldEmail).size());
		// and a second pending mail to the old address in another case, and a pending mail of another account
		enqueueHello(upperOldEmail);
		enqueueHello(otherEmail);

		// when teacher A corrects the email, the clock is moved past the retry delay and the worker runs due jobs
		var response = correct(teacher, path(student), newEmail);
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
	@DisplayName("[accounts/R23-S20] A case-only correction sends only the new link")
	void aCaseOnlyCorrectionSendsOnlyTheNewLink() {
		// given smtp mode, a logged-in teacher A and an assigned student with no password and a pending
		// set-password mail to that address
		TestClient teacher = teacher();
		String email = address("case.r23s20");
		String newEmail = email.substring(0, 1).toUpperCase() + email.substring(1);
		teacher.post("/api/teacher/students", teacherBody(email, "en")).then().statusCode(201);
		UUID student = idOf(email);
		String older = linkOfPendingToken(student);

		// when teacher A corrects the email to the same address in another case and the worker runs due jobs
		var response = correct(teacher, path(student), newEmail);
		worker.runDue();

		// then the correction is 200
		response.then().statusCode(200);
		// and exactly one mail goes to the address, with the new link
		assertEquals(1, sender.sentTo(newEmail).size() + sender.sentTo(email).size());
		String link = linkIn(
				sender.sentTo(newEmail).isEmpty() ? sender.sentTo(email).get(0) : sender.sentTo(newEmail).get(0));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		assertTrue(!link.contains(older));
		// and the older link gets 410 with code LINK_INVALID
		setPassword(SET_PASSWORD_PREFIX + older, OLDER_PASSWORD).then().statusCode(410).body("code",
				equalTo("LINK_INVALID"));
	}

	/** The raw token of the unused set-password link cannot be read back, so the pending mail's link is parsed. */
	private String linkOfPendingToken(UUID student) {
		String body = jobsFor(emailOf(student)).get(0).payload().path("body").asString();
		return tokenFrom(linkIn(body));
	}
}
