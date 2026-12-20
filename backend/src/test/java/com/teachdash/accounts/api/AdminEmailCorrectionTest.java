package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.mail.domain.MailMessage;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R22 (S1, S2, S4 to S9, S11, S13): the admin corrects a teacher's email in smtp mode. */
class AdminEmailCorrectionTest extends EmailCorrectionTest {

	private UUID adminId;

	private TestClient admin() {
		TestClient admin = loggedInAdmin();
		adminId = idOf("admin@example.com");
		return admin;
	}

	private static String path(Object id) {
		return "/api/admin/teachers/" + id + "/email";
	}

	private UUID teacherWithoutPassword(String email, String language) {
		return accountWithoutPassword("TEACHER", email, language);
	}

	@Test
	@DisplayName("[accounts/R22-S1] A corrected address gets a set-password link and the old one nothing")
	void aCorrectedAddressGetsALinkAndTheOldOneNothing() {
		// given smtp mode, a logged-in admin, a teacher with the native language "en" and no password, with an unused
		// set-password link issued by the admin
		TestClient admin = admin();
		String oldEmail = address("old.r22s1");
		String newEmail = address("new.r22s1");
		UUID teacher = teacherWithoutPassword(oldEmail, "en");
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email, the worker runs due jobs, the older link is used, and then the new mailed
		// link is used to set the password "new-password-1"
		Response response;
		List<String> lines;
		try (MailLogCapture logs = new MailLogCapture()) {
			response = correct(admin, path(teacher), newEmail);
			lines = logs.allMessages();
		}
		worker.runDue();
		var olderLink = setPassword(SET_PASSWORD_PREFIX + older, OLDER_PASSWORD);
		String link = linkOfMail(newEmail, 0);
		var password = setPassword(link, "new-password-1");

		// then the correction is 200 with exactly the property mailedTo (the new address)
		response.then().statusCode(200);
		assertProperties(response, "mailedTo");
		response.then().body("mailedTo", equalTo(newEmail));
		// and one set-password mail in English goes to the new address with a link that starts with the base URL
		assertEquals(1, sender.sentTo(newEmail).size());
		MailMessage mail = sender.sentTo(newEmail).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and no mail goes to the old address
		assertTrue(sender.sentTo(oldEmail).isEmpty());
		// and the older link gets 410 with code LINK_INVALID
		olderLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the teacher logs in with the new email and "new-password-1" and not with the old email
		password.then().statusCode(200);
		newClient().login(newEmail, "new-password-1").then().statusCode(200);
		newClient().login(oldEmail, "new-password-1").then().statusCode(401);
		// and no log line written by the call contains either address
		assertNoAddressIn(lines, oldEmail, newEmail);
	}

	@Test
	@DisplayName("[accounts/R22-S2] A Russian-speaking teacher gets the Russian text")
	void aRussianSpeakingTeacherGetsTheRussianText() {
		// given smtp mode, a logged-in admin and a teacher with the native language "ru" and no password
		TestClient admin = admin();
		String newEmail = address("new.r22s2");
		UUID teacher = teacherWithoutPassword(address("old.r22s2"), "ru");

		// when the admin corrects the email and the worker runs due jobs
		var response = correct(admin, path(teacher), newEmail);
		worker.runDue();

		// then the response is 200 with mailedTo
		response.then().statusCode(200);
		assertProperties(response, "mailedTo");
		// and the mail's subject and body are in Russian and carry a set-password link
		assertEquals(1, sender.sentTo(newEmail).size());
		MailMessage mail = sender.sentTo(newEmail).get(0);
		assertTrue(hasCyrillic(mail.subject()), mail.subject());
		assertTrue(hasCyrillic(mail.body()), mail.body());
		assertTrue(linkIn(mail).startsWith(SET_PASSWORD_PREFIX), mail.body());
	}

	@Test
	@DisplayName("[accounts/R22-S4] A teacher with a password keeps the address")
	void aTeacherWithAPasswordKeepsTheAddress() {
		// given smtp mode, a logged-in admin and a teacher with a password and an unused reset link
		TestClient admin = admin();
		String email = address("anna.r22s4");
		UUID teacher = createTeacher(email, "teacher-password-1");
		String older = createToken(teacher, "RESET_PASSWORD", false, adminId);

		// when the admin corrects the email
		var response = correct(admin, path(teacher), address("new.r22s4"));
		worker.runDue();

		// then the response is 409 with code EMAIL_LOCKED
		response.then().statusCode(409).body("code", equalTo("EMAIL_LOCKED"));
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(teacher, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S5] A deactivated teacher keeps the address")
	void aDeactivatedTeacherKeepsTheAddress() {
		// given smtp mode, a logged-in admin and a deactivated teacher with no password and an unused set-password link
		TestClient admin = admin();
		String email = address("anna.r22s5");
		UUID teacher = teacherWithoutPassword(email, "en");
		createToken(teacher, "SET_PASSWORD", false, adminId);
		deactivate(teacher);

		// when the admin corrects the email
		var response = correct(admin, path(teacher), address("new.r22s5"));
		worker.runDue();

		// then the response is 409 with code TARGET_ACCOUNT_DEACTIVATED
		response.then().statusCode(409).body("code", equalTo("TARGET_ACCOUNT_DEACTIVATED"));
		// and the email is unchanged, the older link is still unused and no new link is stored
		assertEquals(email, emailOf(teacher));
		assertEquals(1, tokenCount(teacher));
		assertEquals(1, unusedTokens(teacher));
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S6] An address of another account is refused in any case")
	void anAddressOfAnotherAccountIsRefusedInAnyCase() {
		// given smtp mode, a logged-in admin, a teacher with no password and an unused set-password link, and another
		// teacher, a student and the admin with their own addresses
		TestClient admin = admin();
		String email = address("anna.r22s6");
		UUID teacher = teacherWithoutPassword(email, "en");
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);
		String otherTeacher = address("bea.r22s6");
		String student = address("nina.r22s6");
		createTeacher(otherTeacher, "teacher-password-1");
		createStudent(student, "student-password-1");

		// when the admin corrects the email to each of the three addresses, once as stored and once in upper case
		List<Response> responses = List.of(
				correct(admin, path(teacher), otherTeacher),
				correct(admin, path(teacher), otherTeacher.toUpperCase()),
				correct(admin, path(teacher), student),
				correct(admin, path(teacher), student.toUpperCase()),
				correct(admin, path(teacher), "admin@example.com"),
				correct(admin, path(teacher), "ADMIN@EXAMPLE.COM"));
		worker.runDue();

		// then all six responses are 409 with exactly the errors [{field: "email", code: "EMAIL_TAKEN"}]
		responses.forEach(EmailCorrectionTest::assertEmailTaken);
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(teacher, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S7] Whitespace is trimmed and the same address in another case is accepted")
	void whitespaceIsTrimmedAndTheSameAddressInAnotherCaseIsAccepted() {
		// given smtp mode, a logged-in admin and a teacher with a lower-case address and no password
		TestClient admin = admin();
		String stored = address("anna.r22s7");
		String upper = stored.toUpperCase();
		UUID teacher = teacherWithoutPassword(stored, "en");

		// when the admin corrects the email to the upper-case address with whitespace around it and the worker runs
		var response = correct(admin, path(teacher), "  " + upper + "  ");
		worker.runDue();

		// then the response is 200 with mailedTo (the upper-case address)
		response.then().statusCode(200).body("mailedTo", equalTo(upper));
		// and the stored email is that address with no surrounding whitespace
		assertEquals(upper, emailOf(teacher));
		// and one set-password mail goes to it
		assertEquals(1, sender.sentTo(upper).size());
	}

	@Test
	@DisplayName("[accounts/R22-S8] An email that breaks the rule changes nothing")
	void anEmailThatBreaksTheRuleChangesNothing() {
		// given smtp mode, a logged-in admin and a teacher with no password and an unused set-password link
		TestClient admin = admin();
		String email = address("anna.r22s8");
		UUID teacher = teacherWithoutPassword(email, "en");
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email to a blank value, to a value of 321 characters and to a value that is not
		// an address, and sends a request with no email
		List<Response> responses = List.of(
				correct(admin, path(teacher), "   "),
				correct(admin, path(teacher), "a".repeat(309) + "@example.com"),
				correct(admin, path(teacher), "not-an-address"),
				admin.post(path(teacher), java.util.Map.of()));
		worker.runDue();

		// then all four responses are 400 with code VALIDATION_FAILED
		responses.forEach(r -> r.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED")));
		// and the email is unchanged and the older link still sets the password
		assertNothingChanged(teacher, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S9] A throttled new address changes nothing")
	void aThrottledNewAddressChangesNothing() {
		// given smtp mode, a logged-in admin, a teacher with no password and an unused set-password link, and a new
		// address that has already used its 5 mails of the hour
		TestClient admin = admin();
		String email = address("anna.r22s9");
		String newEmail = address("new.r22s9");
		UUID teacher = teacherWithoutPassword(email, "en");
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);
		useUpTheThrottle(newEmail);
		worker.runDue();
		int sentBefore = sender.sentTo(newEmail).size();

		// when the admin corrects the email to that address
		var response = correct(admin, path(teacher), newEmail);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After header
		assertMailThrottled(response);
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(teacher, email, older);
		// and no mail is sent
		assertEquals(5, jobsFor(newEmail).size());
		assertEquals(sentBefore, sender.sentTo(newEmail).size());
	}

	@Test
	@DisplayName("[accounts/R22-S11] Ids that are not teachers are not found")
	void idsThatAreNotTeachersAreNotFound() {
		// given smtp mode, a logged-in admin, a student and a second admin with an unused link each, and an id with
		// no account
		TestClient admin = admin();
		String studentEmail = address("nina.r22s11");
		String adminEmail = address("admin.r22s11");
		UUID student = accountWithoutPassword("STUDENT", studentEmail, "en");
		UUID secondAdmin = createUser("ADMIN", "Admin Two", adminEmail, null, true);
		String studentLink = createToken(student, "SET_PASSWORD", false, adminId);
		String adminLink = createToken(secondAdmin, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email of the student, of the second admin, of the unknown id and of "not-a-uuid"
		List<Response> responses = List.of(
				correct(admin, path(student), address("new.r22s11")),
				correct(admin, path(secondAdmin), address("new2.r22s11")),
				correct(admin, path(UUID.randomUUID()), address("new3.r22s11")),
				correct(admin, path("not-a-uuid"), address("new4.r22s11")));
		worker.runDue();

		// then all four responses are 404 with code NOT_FOUND
		responses.forEach(r -> r.then().statusCode(404).body("code", equalTo("NOT_FOUND")));
		// and the two accounts keep their email and their unused link
		assertNothingChanged(student, studentEmail, studentLink);
		assertNothingChanged(secondAdmin, adminEmail, adminLink);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S13] A deactivated teacher with a password gets the deactivated error, a taken address on a teacher with a password gets the locked error")
	void theDeactivatedErrorAndTheLockedErrorComeBeforeTheTakenError() {
		// given smtp mode, a logged-in admin, a deactivated teacher with a password and an unused reset link, a
		// teacher with a password and an unused reset link, and another account with its own address
		TestClient admin = admin();
		String deactivatedEmail = address("anna.r22s13");
		String lockedEmail = address("bea.r22s13");
		String otherEmail = address("nina.r22s13");
		UUID deactivated = createUser("TEACHER", "Anna", deactivatedEmail, "teacher-password-1", false);
		UUID locked = createTeacher(lockedEmail, "teacher-password-2");
		createStudent(otherEmail, "student-password-1");
		createToken(deactivated, "RESET_PASSWORD", false, adminId);
		createToken(locked, "RESET_PASSWORD", false, adminId);

		// when the admin corrects the email of the deactivated teacher to a new address, and of the other teacher to
		// the address of the other account
		var first = correct(admin, path(deactivated), address("new.r22s13"));
		var second = correct(admin, path(locked), otherEmail);
		worker.runDue();

		// then the first response is 409 with code TARGET_ACCOUNT_DEACTIVATED and the second is 409 with code EMAIL_LOCKED
		first.then().statusCode(409).body("code", equalTo("TARGET_ACCOUNT_DEACTIVATED"));
		second.then().statusCode(409).body("code", equalTo("EMAIL_LOCKED"));
		// and both emails are unchanged, both older links are still unused and no new link is stored
		assertEquals(deactivatedEmail, emailOf(deactivated));
		assertEquals(lockedEmail, emailOf(locked));
		assertEquals(1, tokenCount(deactivated));
		assertEquals(1, tokenCount(locked));
		assertEquals(1, unusedTokens(deactivated));
		assertEquals(1, unusedTokens(locked));
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R22-S12] Only an admin with a session and a CSRF token may correct a teacher's email")
	void onlyAnAdminWithASessionAndACsrfTokenMayCorrectATeachersEmail() {
		// given smtp mode, a teacher with no password and an unused set-password link, a logged-in teacher, a
		// logged-in student, an admin with no CSRF token and a client with a CSRF token and no session
		TestClient adminWithoutToken = admin().snapshot().withoutCsrfHeader();
		String email = address("anna.r22s12");
		UUID target = teacherWithoutPassword(email, "en");
		String older = createToken(target, "SET_PASSWORD", false, adminId);
		String teacherEmail = address("other.r22s12");
		createTeacher(teacherEmail, "teacher-pass-1");
		String studentEmail = address("mia.r22s12");
		createStudent(studentEmail, "student-pass-1");
		TestClient teacher = loggedInAs(teacherEmail);
		TestClient student = loggedInAs(studentEmail);
		TestClient anonymous = newClient();
		String newEmail = address("new.r22s12");

		// when each of them calls POST /api/admin/teachers/{id}/email for that teacher
		var byTeacher = correct(teacher, path(target), newEmail);
		var byStudent = correct(student, path(target), newEmail);
		var byAdminWithoutToken = correct(adminWithoutToken, path(target), newEmail);
		var byAnonymous = correct(anonymous, path(target), newEmail);
		worker.runDue();

		// then the teacher's and the student's responses are 403
		byTeacher.then().statusCode(403);
		byStudent.then().statusCode(403);
		// and the admin without the token gets 403 with code CSRF_INVALID
		byAdminWithoutToken.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and the client without a session gets 401
		byAnonymous.then().statusCode(401);
		// and the email is unchanged, the older link still sets the password and no mail is sent
		assertNothingChanged(target, email, older);
		assertNoMailQueued();
	}
}
