package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.mail.domain.MailMessage;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** accounts R23 (S1, S2, S4 to S12, S15): a teacher corrects an assigned student's email in smtp mode. */
class StudentEmailCorrectionTest extends EmailCorrectionTest {

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private UUID ownStudentWithoutPassword(String email, String language) {
		UUID student = accountWithoutPassword("STUDENT", email, language);
		assignStudent(teacherId, student);
		return student;
	}

	private static String path(Object id) {
		return "/api/teacher/students/" + id + "/email";
	}

	@Test
	@DisplayName("[accounts/R23-S1] A corrected address gets a set-password link and the old one nothing")
	void aCorrectedAddressGetsALinkAndTheOldOneNothing() {
		// given smtp mode, a logged-in teacher A and a student with the native language "en" and no password,
		// assigned to teacher A, with an unused set-password link issued by teacher A and an older unused one issued
		// by an admin
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String oldEmail = address("old.r23s1");
		String newEmail = address("new.r23s1");
		UUID student = ownStudentWithoutPassword(oldEmail, "en");
		String byTeacher = createToken(student, "SET_PASSWORD", false, teacherId);
		String byAdmin = createToken(student, "SET_PASSWORD", false, adminId);

		// when teacher A corrects the email, the worker runs due jobs, both older links are used, and then the new
		// mailed link is used to set the password "new-password-1"
		Response response;
		List<String> lines;
		try (MailLogCapture logs = new MailLogCapture()) {
			response = correct(teacher, path(student), newEmail);
			lines = logs.allMessages();
		}
		worker.runDue();
		var firstOlder = setPassword(SET_PASSWORD_PREFIX + byTeacher, OLDER_PASSWORD);
		var secondOlder = setPassword(SET_PASSWORD_PREFIX + byAdmin, OLDER_PASSWORD);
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
		// and both older links get 410 with code LINK_INVALID
		firstOlder.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		secondOlder.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the student logs in with the new email and "new-password-1" and not with the old email
		password.then().statusCode(200);
		newClient().login(newEmail, "new-password-1").then().statusCode(200);
		newClient().login(oldEmail, "new-password-1").then().statusCode(401);
		// and no log line written by the call contains either address
		assertNoAddressIn(lines, oldEmail, newEmail);
	}

	@Test
	@DisplayName("[accounts/R23-S2] A Russian-speaking student gets the Russian text")
	void aRussianSpeakingStudentGetsTheRussianText() {
		// given smtp mode, a logged-in teacher and an assigned student with the native language "ru" and no password
		TestClient teacher = teacher();
		String newEmail = address("new.r23s2");
		UUID student = ownStudentWithoutPassword(address("old.r23s2"), "ru");

		// when the teacher corrects the email and the worker runs due jobs
		var response = correct(teacher, path(student), newEmail);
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
	@DisplayName("[accounts/R23-S4] A student with a password keeps the address")
	void aStudentWithAPasswordKeepsTheAddress() {
		// given smtp mode, a logged-in teacher and an assigned student with a password and an unused reset link
		TestClient teacher = teacher();
		String email = address("mia.r23s4");
		UUID student = createStudent(email, "student-password-1", "en");
		assignStudent(teacherId, student);
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);

		// when the teacher corrects the email
		var response = correct(teacher, path(student), address("new.r23s4"));
		worker.runDue();

		// then the response is 409 with code EMAIL_LOCKED
		response.then().statusCode(409).body("code", equalTo("EMAIL_LOCKED"));
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S5] A deactivated student keeps the address")
	void aDeactivatedStudentKeepsTheAddress() {
		// given smtp mode, a logged-in teacher and an assigned student with no password and an unused set-password
		// link, created by fixture as deactivated
		TestClient teacher = teacher();
		String email = address("mia.r23s5");
		UUID student = ownStudentWithoutPassword(email, "en");
		createToken(student, "SET_PASSWORD", false, teacherId);
		deactivate(student);

		// when the teacher corrects the email
		var response = correct(teacher, path(student), address("new.r23s5"));
		worker.runDue();

		// then the response is 409 with code TARGET_ACCOUNT_DEACTIVATED
		response.then().statusCode(409).body("code", equalTo("TARGET_ACCOUNT_DEACTIVATED"));
		// and the email is unchanged, the older link is still unused and no new link is stored
		assertEquals(email, emailOf(student));
		assertEquals(1, tokenCount(student));
		assertEquals(1, unusedTokens(student));
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S6] An address of another account is refused in any case")
	void anAddressOfAnotherAccountIsRefusedInAnyCase() {
		// given smtp mode, a logged-in teacher, an assigned student with no password and an unused set-password link,
		// and another student, a teacher and an admin with their own addresses
		TestClient teacher = teacher();
		String email = address("mia.r23s6");
		UUID student = ownStudentWithoutPassword(email, "en");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);
		String otherStudent = address("nina.r23s6");
		String otherTeacher = address("bea.r23s6");
		createStudent(otherStudent, "student-password-1");
		createTeacher(otherTeacher, "teacher-password-1");
		createAdmin("admin@example.com", "admin-password-1");

		// when the teacher corrects the email to each of the three addresses, once as stored and once in upper case
		List<Response> responses = List.of(
				correct(teacher, path(student), otherStudent),
				correct(teacher, path(student), otherStudent.toUpperCase()),
				correct(teacher, path(student), otherTeacher),
				correct(teacher, path(student), otherTeacher.toUpperCase()),
				correct(teacher, path(student), "admin@example.com"),
				correct(teacher, path(student), "ADMIN@EXAMPLE.COM"));
		worker.runDue();

		// then all six responses are 409 with exactly the errors [{field: "email", code: "EMAIL_TAKEN"}]
		responses.forEach(EmailCorrectionTest::assertEmailTaken);
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S7] Whitespace is trimmed and the same address in another case is accepted")
	void whitespaceIsTrimmedAndTheSameAddressInAnotherCaseIsAccepted() {
		// given smtp mode, a logged-in teacher and an assigned student with a lower-case address and no password
		TestClient teacher = teacher();
		String stored = address("mia.r23s7");
		String upper = stored.toUpperCase();
		UUID student = ownStudentWithoutPassword(stored, "en");

		// when the teacher corrects the email to the upper-case address with whitespace around it and the worker runs
		var response = correct(teacher, path(student), "  " + upper + "  ");
		worker.runDue();

		// then the response is 200 with mailedTo (the upper-case address)
		response.then().statusCode(200).body("mailedTo", equalTo(upper));
		// and the stored email is that address with no surrounding whitespace
		assertEquals(upper, emailOf(student));
		// and one set-password mail goes to it
		assertEquals(1, sender.sentTo(upper).size());
	}

	@Test
	@DisplayName("[accounts/R23-S8] An email that breaks the rule changes nothing")
	void anEmailThatBreaksTheRuleChangesNothing() {
		// given smtp mode, a logged-in teacher and an assigned student with no password and an unused set-password link
		TestClient teacher = teacher();
		String email = address("mia.r23s8");
		UUID student = ownStudentWithoutPassword(email, "en");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);

		// when the teacher corrects the email to a blank value, to a value of 321 characters and to a value that is
		// not an address, and sends a request with no email
		List<Response> responses = List.of(
				correct(teacher, path(student), "   "),
				correct(teacher, path(student), "a".repeat(309) + "@example.com"),
				correct(teacher, path(student), "not-an-address"),
				teacher.post(path(student), Map.of()));
		worker.runDue();

		// then all four responses are 400 with code VALIDATION_FAILED
		responses.forEach(r -> r.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED")));
		// and the email is unchanged and the older link still sets the password
		assertNothingChanged(student, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S9] A throttled new address changes nothing")
	void aThrottledNewAddressChangesNothing() {
		// given smtp mode, a logged-in teacher, an assigned student with no password and an unused set-password link,
		// and a new address that has already used its 5 mails of the hour
		TestClient teacher = teacher();
		String email = address("mia.r23s9");
		String newEmail = address("new.r23s9");
		UUID student = ownStudentWithoutPassword(email, "en");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);
		useUpTheThrottle(newEmail);
		worker.runDue();
		int sentBefore = sender.sentTo(newEmail).size();

		// when the teacher corrects the email to that address
		var response = correct(teacher, path(student), newEmail);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After header
		assertMailThrottled(response);
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail is sent
		assertEquals(5, jobsFor(newEmail).size());
		assertEquals(sentBefore, sender.sentTo(newEmail).size());
	}

	@Test
	@DisplayName("[accounts/R23-S10] An address the mail queue cannot take changes nothing")
	void anAddressTheMailQueueCannotTakeChangesNothing() {
		// given smtp mode, a logged-in teacher and an assigned student with no password and an unused set-password link
		TestClient teacher = teacher();
		String email = address("mia.r23s10");
		UUID student = ownStudentWithoutPassword(email, "en");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);

		// when the teacher corrects the email to an address with a quoted local part that contains a comma
		var response = correct(teacher, path(student), quotedAddress("c,d"));
		worker.runDue();

		// then the response is 422 with code EMAIL_NOT_DELIVERABLE
		response.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S11] Students that are not the caller's are not found")
	void studentsThatAreNotTheCallersAreNotFound() {
		// given smtp mode, a logged-in teacher A, a student assigned to teacher B and a student with no teacher, each
		// with no password and an unused set-password link, a student assigned to teacher B with a password and an
		// unused reset link, a teacher B account, and an id with no account
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String teacherBEmail = address("bea.r23s11");
		String ofBEmail = address("nina.r23s11");
		String freeEmail = address("dina.r23s11");
		UUID teacherB = accountWithoutPassword("TEACHER", teacherBEmail, "en");
		UUID ofB = accountWithoutPassword("STUDENT", ofBEmail, "en");
		assignStudent(teacherB, ofB);
		UUID free = accountWithoutPassword("STUDENT", freeEmail, "en");
		String teacherBLink = createToken(teacherB, "SET_PASSWORD", false, adminId);
		String ofBLink = createToken(ofB, "SET_PASSWORD", false, teacherB);
		String freeLink = createToken(free, "SET_PASSWORD", false, adminId);
		String lockedOfBEmail = address("bo.r23s11");
		UUID lockedOfB = createStudent(lockedOfBEmail, "student-password-1");
		assignStudent(teacherB, lockedOfB);
		createToken(lockedOfB, "RESET_PASSWORD", false, teacherB);

		// when teacher A corrects the email of each of the three students, of teacher B, of the unknown id and of the
		// id "not-a-uuid"
		List<Response> responses = List.of(
				correct(teacher, path(ofB), address("new1.r23s11")),
				correct(teacher, path(free), address("new2.r23s11")),
				correct(teacher, path(lockedOfB), address("new6.r23s11")),
				correct(teacher, path(teacherB), address("new3.r23s11")),
				correct(teacher, path(UUID.randomUUID()), address("new4.r23s11")),
				correct(teacher, path("not-a-uuid"), address("new5.r23s11")));
		worker.runDue();

		// then all six responses are 404 with code NOT_FOUND
		responses.forEach(r -> r.then().statusCode(404).body("code", equalTo("NOT_FOUND")));
		// and the accounts keep their email and their unused link
		assertNothingChanged(ofB, ofBEmail, ofBLink);
		assertNothingChanged(free, freeEmail, freeLink);
		assertNothingChanged(teacherB, teacherBEmail, teacherBLink);
		assertEquals(lockedOfBEmail, emailOf(lockedOfB));
		assertEquals(1, tokenCount(lockedOfB));
		assertEquals(1, unusedTokens(lockedOfB));
		// and no mail.send job exists
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S12] Only a teacher with a session and a CSRF token may correct a student's email")
	void onlyATeacherWithASessionAndACsrfTokenMayCorrectAStudentsEmail() {
		// given smtp mode, a student assigned to teacher A with no password and an unused set-password link, a
		// logged-in admin, a logged-in student, teacher A with no CSRF token and a client with a CSRF token and no session
		TestClient teacherA = teacher();
		String email = address("mia.r23s12");
		UUID student = ownStudentWithoutPassword(email, "en");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);
		TestClient admin = loggedInAdmin();
		String otherEmail = address("other.r23s12");
		createStudent(otherEmail, "student-password-1");
		TestClient otherStudent = loggedInAs(otherEmail);
		TestClient withoutToken = teacherA.snapshot().withoutCsrfHeader();
		TestClient anonymous = newClient();
		String newEmail = address("new.r23s12");

		// when each of them calls POST /api/teacher/students/{id}/email for that student
		var byAdmin = correct(admin, path(student), newEmail);
		var byStudent = correct(otherStudent, path(student), newEmail);
		var byTeacherWithoutToken = correct(withoutToken, path(student), newEmail);
		var byAnonymous = correct(anonymous, path(student), newEmail);
		worker.runDue();

		// then the admin's and the student's responses are 403
		byAdmin.then().statusCode(403);
		byStudent.then().statusCode(403);
		// and teacher A without the token gets 403 with code CSRF_INVALID
		byTeacherWithoutToken.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and the client without a session gets 401
		byAnonymous.then().statusCode(401);
		// and the email is unchanged, the older link still sets the password and no mail is sent
		assertNothingChanged(student, email, older);
		assertNoMailQueued();
	}

	@Test
	@DisplayName("[accounts/R23-S15] A deactivated student with a password gets the deactivated error, a taken address on a student with a password gets the locked error")
	void theDeactivatedErrorAndTheLockedErrorComeBeforeTheTakenError() {
		// given smtp mode, a logged-in teacher, a deactivated assigned student with a password and an unused reset
		// link, an assigned student with a password and an unused reset link, and another account with its own address
		TestClient teacher = teacher();
		String deactivatedEmail = address("mia.r23s15");
		String lockedEmail = address("nina.r23s15");
		String otherEmail = address("bea.r23s15");
		UUID deactivated = createUser("STUDENT", "Mia", deactivatedEmail, "student-password-1", false);
		UUID locked = createStudent(lockedEmail, "student-password-2");
		assignStudent(teacherId, deactivated);
		assignStudent(teacherId, locked);
		createTeacher(otherEmail, "teacher-password-2");
		createToken(deactivated, "RESET_PASSWORD", false, teacherId);
		createToken(locked, "RESET_PASSWORD", false, teacherId);

		// when the teacher corrects the email of the deactivated student to a new address, and of the other student to
		// the address of the other account
		var first = correct(teacher, path(deactivated), address("new.r23s15"));
		var second = correct(teacher, path(locked), otherEmail);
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
}
