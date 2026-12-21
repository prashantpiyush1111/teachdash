package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.EmailCorrectionTest;
import com.teachdash.support.TestClient;

/** accounts R23-S13, R23-S14, R23-S17 and R23-S18: the per-teacher budget of mailed links (student-enrolment R16) in smtp mode. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.teacher-mail.max=2",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class StudentEmailCorrectionBudgetTest extends EmailCorrectionTest {

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	/** Spends the given number of slots by registering students with new addresses. */
	private void spend(TestClient teacher, int slots) {
		for (int i = 0; i < slots; i++) {
			teacher.post("/api/teacher/students", teacherBody(address("budget.r23"), "en")).then().statusCode(201);
		}
	}

	private static String path(Object id) {
		return "/api/teacher/students/" + id + "/email";
	}

	@Test
	@DisplayName("[accounts/R23-S13] Over the teacher budget nothing changes")
	void overTheTeacherBudgetNothingChanges() {
		// given smtp mode, a teacher budget of 2 per hour, a teacher who has used it, and an assigned student with no
		// password and an unused set-password link
		TestClient teacher = teacher();
		spend(teacher, 2);
		String email = address("mia.r23s13");
		String newEmail = address("new.r23s13");
		UUID student = accountWithoutPassword("STUDENT", email, "en");
		assignStudent(teacherId, student);
		String older = createToken(student, "SET_PASSWORD", false, teacherId);
		int jobsBefore = mailJobs().size();

		// when the teacher corrects the email to a new address and the worker runs due jobs
		var response = correct(teacher, path(student), newEmail);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After between 1 and the window in seconds
		assertMailThrottled(response);
		// and the email is unchanged, the older link still sets the password and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail is queued or sent
		assertEquals(jobsBefore, mailJobs().size());
		assertTrue(jobsFor(newEmail).isEmpty());
		assertTrue(sender.sentTo(newEmail).isEmpty());
	}

	@Test
	@DisplayName("[accounts/R23-S14] Refused corrections spend no slot")
	void refusedCorrectionsSpendNoSlot() {
		// given smtp mode, a teacher budget of 2 per hour with one slot left, a student assigned to another teacher,
		// an assigned student with a password, and an assigned student with no password
		TestClient teacher = teacher();
		spend(teacher, 1);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID ofB = accountWithoutPassword("STUDENT", address("nina.r23s14"), "en");
		assignStudent(teacherB, ofB);
		UUID locked = createStudent(address("bea.r23s14"), "student-password-1");
		assignStudent(teacherId, locked);
		UUID free = accountWithoutPassword("STUDENT", address("mia.r23s14"), "en");
		assignStudent(teacherId, free);
		String newEmail = address("new.r23s14");

		// when the teacher corrects the email of the other teacher's student, of the student with a password, and then
		// of the student with no password
		var foreign = correct(teacher, path(ofB), address("new1.r23s14"));
		var lockedResponse = correct(teacher, path(locked), address("new2.r23s14"));
		var corrected = correct(teacher, path(free), newEmail);
		worker.runDue();

		// then the responses are 404 with code NOT_FOUND, 409 with code EMAIL_LOCKED and 200 with mailedTo
		foreign.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		lockedResponse.then().statusCode(409).body("code", equalTo("EMAIL_LOCKED"));
		corrected.then().statusCode(200).body("mailedTo", equalTo(newEmail));
		assertEquals(1, sender.sentTo(newEmail).size());
	}

	@Test
	@DisplayName("[accounts/R23-S17] A taken address spends a slot")
	void aTakenAddressSpendsASlot() {
		// given smtp mode, a teacher budget of 2 per hour with one slot left, two assigned students with no password,
		// and another account with its own address
		TestClient teacher = teacher();
		spend(teacher, 1);
		String firstEmail = address("mia.r23s17");
		String secondEmail = address("nina.r23s17");
		String otherEmail = address("bea.r23s17");
		UUID first = accountWithoutPassword("STUDENT", firstEmail, "en");
		UUID second = accountWithoutPassword("STUDENT", secondEmail, "en");
		assignStudent(teacherId, first);
		assignStudent(teacherId, second);
		createTeacher(otherEmail, "teacher-pass-2");
		String firstLink = createToken(first, "SET_PASSWORD", false, teacherId);
		String secondLink = createToken(second, "SET_PASSWORD", false, teacherId);
		worker.runDue();
		int jobsBefore = mailJobs().size();
		long callsBefore = sender.calls();

		// when the teacher corrects the email of the first student to the address of the other account, and then of
		// the second student to a new address
		var taken = correct(teacher, path(first), otherEmail);
		var throttled = correct(teacher, path(second), address("new.r23s17"));
		worker.runDue();

		// then the first response is 409 with code EMAIL_TAKEN and the second is 429 with code RATE_LIMITED
		assertEmailTaken(taken);
		assertMailThrottled(throttled);
		// and the first student's email and unused set-password link are unchanged after the 409
		assertNothingChanged(first, firstEmail, firstLink);
		// and the second student's email is unchanged
		assertNothingChanged(second, secondEmail, secondLink);
		// and no mail is queued
		assertEquals(jobsBefore, mailJobs().size());
		assertEquals(callsBefore, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R23-S18] Over the budget a taken address answers 429")
	void overTheBudgetATakenAddressAnswers429() {
		// given smtp mode, a teacher budget of 2 per hour, a teacher who has used it, an assigned student with no
		// password and an unused set-password link, and another account with its own address
		TestClient teacher = teacher();
		spend(teacher, 2);
		String email = address("mia.r23s18");
		String otherEmail = address("bea.r23s18");
		UUID student = accountWithoutPassword("STUDENT", email, "en");
		assignStudent(teacherId, student);
		createTeacher(otherEmail, "teacher-pass-2");
		String older = createToken(student, "SET_PASSWORD", false, teacherId);
		worker.runDue();
		int jobsBefore = mailJobs().size();
		long callsBefore = sender.calls();

		// when the teacher corrects the email of the student to the address of the other account
		var response = correct(teacher, path(student), otherEmail);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After between 1 and the window in seconds
		assertMailThrottled(response);
		// and the email and the link are unchanged and no new link is stored
		assertNothingChanged(student, email, older);
		// and no mail is queued or sent
		assertEquals(jobsBefore, mailJobs().size());
		assertTrue(jobsFor(otherEmail).isEmpty());
		assertEquals(callsBefore, sender.calls());
	}
}
