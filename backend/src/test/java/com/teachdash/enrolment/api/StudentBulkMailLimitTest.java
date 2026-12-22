package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.assertFailed;
import static com.teachdash.enrolment.api.StudentBulk.assignmentsOfTeacher;
import static com.teachdash.enrolment.api.StudentBulk.line;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static com.teachdash.enrolment.api.StudentBulk.usersWithEmail;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * student-enrolment R17-S7 to R17-S9, R17-S11 and R17-S12: the per-teacher budget of mailed links (R16) shared
 * between bulk lines, single registrations and reset links.
 */
@TestPropertySource(properties = {
		"teachdash.rate-limit.teacher-mail.max=2",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class StudentBulkMailLimitTest extends SmtpModeTest {

	private static final String STUDENTS = "/api/teacher/students";

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private Response register(TestClient client, String email) {
		return client.post(STUDENTS, teacherBody(email, "en"));
	}

	private static String quotedAddress(String name) {
		return "\"" + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	private static void assertRetryAfterSeconds(Response response, int index) {
		response.then()
				.body("results[" + index + "].retryAfterSeconds", greaterThanOrEqualTo(1))
				.body("results[" + index + "].retryAfterSeconds", lessThanOrEqualTo(3600));
	}

	@Test
	@DisplayName("[student-enrolment/R17-S7] A line over the teacher budget fails and stores nothing")
	void aLineOverTheTeacherBudgetFailsAndStoresNothing() {
		// given smtp mode, a teacher budget of 2 per hour with one slot used, and a logged-in teacher
		TestClient teacher = teacher();
		register(teacher, address("used.r17s7")).then().statusCode(201);
		String first = address("anna.r17s7");
		String second = address("bea.r17s7");
		String third = address("cora.r17s7");
		long assignmentsBefore = assignmentsOfTeacher(jdbc, teacherId);
		long tokensBefore = countRows("one_time_tokens");

		// when the teacher adds three lines with new emails and the worker runs due jobs
		var response = teacher.post(PATH, request(lines(first, second, third)));
		worker.runDue();
		var later = register(teacher, address("later.r17s7"));

		// then the response is 200 with created 1 and failed 2
		assertCounts(response, 1, 2);
		// and line 0 is created
		assertCreated(response, 0, first);
		// and lines 1 and 2 fail with RATE_LIMITED and retryAfterSeconds between 1 and the window in seconds
		assertFailed(response, 1, "RATE_LIMITED");
		assertFailed(response, 2, "RATE_LIMITED");
		assertRetryAfterSeconds(response, 1);
		assertRetryAfterSeconds(response, 2);
		// and no account, assignment or link exists for them
		assertEquals(0, usersWithEmail(jdbc, second));
		assertEquals(0, usersWithEmail(jdbc, third));
		assertEquals(assignmentsBefore + 1, assignmentsOfTeacher(jdbc, teacherId));
		assertEquals(tokensBefore + 1, countRows("one_time_tokens"));
		// and only one mail is sent
		assertEquals(1, sender.sentTo(first).size());
		assertEquals(0, sender.callsTo(second));
		assertEquals(0, sender.callsTo(third));
		assertTrue(jobsFor(second).isEmpty());
		assertTrue(jobsFor(third).isEmpty());
		// and a later single registration is 429
		assertMailThrottled(later);
	}

	@Test
	@DisplayName("[student-enrolment/R17-S8] Bulk and single calls share the budget")
	void bulkAndSingleCallsShareTheBudget() {
		// given smtp mode, a teacher budget of 2 per hour, and a logged-in teacher who has registered one student with
		// POST /api/teacher/students, and a student assigned to the teacher
		TestClient teacher = teacher();
		register(teacher, address("single.r17s8")).then().statusCode(201);
		UUID assigned = createStudent(address("assigned.r17s8"), "old-password-1", "en");
		assignStudent(teacherId, assigned);

		// when the teacher adds two lines with new emails, and then requests a reset link for the assigned student
		String first = address("anna.r17s8");
		var response = teacher.post(PATH, request(lines(first, address("bea.r17s8"))));
		var reset = teacher.post(STUDENTS + "/" + assigned + "/reset-link");

		// then line 0 is created
		assertCounts(response, 1, 1);
		assertCreated(response, 0, first);
		// and line 1 fails with RATE_LIMITED
		assertFailed(response, 1, "RATE_LIMITED");
		// and the reset link request is 429 RATE_LIMITED
		assertMailThrottled(reset);
	}

	@Test
	@DisplayName("[student-enrolment/R17-S9] Refused lines spend no slot")
	void refusedLinesSpendNoSlot() {
		// given smtp mode, a teacher budget of 2 per hour, a student already assigned to the teacher and a logged-in
		// teacher
		TestClient teacher = teacher();
		String assignedEmail = address("assigned.r17s9");
		UUID assigned = createStudent(assignedEmail, "old-password-1", "en");
		assignStudent(teacherId, assigned);
		String first = address("anna.r17s9");
		String second = address("bea.r17s9");

		// when the teacher adds lines with an invalid email, the assigned student's email, a new email, and another
		// new email
		var response = teacher.post(PATH, request(List.of(
				line("Nina", "not-an-email"), line(assignedEmail), line(first), line(second))));

		// then lines 0 and 1 fail with VALIDATION_FAILED and ALREADY_ENROLLED
		assertCounts(response, 2, 2);
		assertFailed(response, 0, "VALIDATION_FAILED");
		assertFailed(response, 1, "ALREADY_ENROLLED");
		// and lines 2 and 3 are created
		assertCreated(response, 2, first);
		assertCreated(response, 3, second);
	}

	@Test
	@DisplayName("[student-enrolment/R17-S11] A throttled address fails its line")
	void aThrottledAddressFailsItsLine() {
		// given smtp mode, a teacher budget of 2 per hour, a recipient address that has used its mail throttle, and a
		// logged-in teacher
		TestClient teacher = teacher();
		String throttled = address("anna.r17s11");
		String fresh = address("bea.r17s11");
		String third = address("cora.r17s11");
		useUpTheThrottle(throttled);
		worker.runDue();
		int sentBefore = sender.sentTo(throttled).size();

		// when the teacher adds a line with that address and a line with a new address, and then registers a student
		// with a third address through POST /api/teacher/students
		var response = teacher.post(PATH, request(lines(throttled, fresh)));
		worker.runDue();
		var single = register(teacher, third);

		// then line 0 fails with RATE_LIMITED and retryAfterSeconds
		assertCounts(response, 1, 1);
		assertFailed(response, 0, "RATE_LIMITED");
		assertRetryAfterSeconds(response, 0);
		// and nothing is stored for it
		assertEquals(0, usersWithEmail(jdbc, throttled));
		// and line 1 is created
		assertCreated(response, 1, fresh);
		// and no mail is sent to the throttled address
		assertEquals(5, jobsFor(throttled).size());
		assertEquals(sentBefore, sender.sentTo(throttled).size());
		// and the single registration is 429 RATE_LIMITED because the slot of line 0 stays spent
		assertMailThrottled(single);
	}

	@Test
	@DisplayName("[student-enrolment/R17-S12] A refused address fails its line and spends its slot")
	void aRefusedAddressFailsItsLineAndSpendsItsSlot() {
		// given smtp mode, a teacher budget of 2 per hour, an address the mail queue refuses, and a logged-in teacher
		TestClient teacher = teacher();
		String refused = quotedAddress("e,f");
		String first = address("anna.r17s12");
		String second = address("bea.r17s12");

		// when the teacher adds a line with that address, then a line with a new valid address, then another new
		// valid address
		var response = teacher.post(PATH, request(lines(refused, first, second)));

		// then line 0 fails with EMAIL_NOT_DELIVERABLE
		assertCounts(response, 1, 2);
		assertFailed(response, 0, "EMAIL_NOT_DELIVERABLE");
		// and nothing is stored for it
		assertEquals(0, usersWithEmail(jdbc, refused));
		// and line 1 is created
		assertCreated(response, 1, first);
		// and line 2 fails with RATE_LIMITED
		assertFailed(response, 2, "RATE_LIMITED");
	}
}
