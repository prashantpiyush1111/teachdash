package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.assertFailed;
import static com.teachdash.enrolment.api.StudentBulk.error;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static com.teachdash.enrolment.api.StudentBulk.usersWithEmail;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;

import com.teachdash.common.ApiException;
import com.teachdash.enrolment.domain.StudentRegistrationService;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/**
 * student-enrolment R17-S10, R17-S16 and R18-S9: response mode with a teacher budget of 2 per hour. The spy is reset by Spring
 * after each test.
 */
@TestPropertySource(properties = {
		"teachdash.rate-limit.teacher-mail.max=2",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class StudentBulkResponseModeTest extends ApiTest {

	@MockitoSpyBean
	private StudentRegistrationService registration;

	private long mailJobs() {
		return new JobRows(jdbc, clock).readAll().stream().filter(row -> "mail.send".equals(row.type())).count();
	}

	@Test
	@DisplayName("[student-enrolment/R17-S10] response mode spends no slot")
	void responseModeSpendsNoSlot() {
		// given response mode, a teacher budget of 2 per hour and a logged-in teacher
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String first = "anna.r17s10@example.com";
		String second = "bea.r17s10@example.com";
		String third = "cora.r17s10@example.com";

		// when the teacher adds three lines with new emails
		var response = teacher.post(PATH, request(lines(first, second, third)));

		// then all three lines are created with setPasswordLink, and none fails with RATE_LIMITED
		assertCounts(response, 3, 0);
		assertCreated(response, 0, first);
		assertCreated(response, 1, second);
		assertCreated(response, 2, third);
		for (int i = 0; i < 3; i++) {
			response.then().body("results[" + i + "].setPasswordLink",
					startsWith(APP_BASE_URL + "/set-password#token="));
		}
	}

	@Test
	@DisplayName("[student-enrolment/R17-S16] A line refused with another client error keeps its code")
	void aLineRefusedWithAnotherClientErrorKeepsItsCode() {
		// given response mode, a logged-in teacher, and the single-student path refusing line 1 with a 409 client
		// error with code STUDENT_LIMIT_REACHED and one errors entry (field email), line 2 with a 403 client error
		// with another code and retryAfterSeconds 60, and failing line 3 with a 500 server error
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String[] emails = {
				"anna.r17s16@example.com", "bea.r17s16@example.com", "cora.r17s16@example.com",
				"dina.r17s16@example.com"
		};
		refuseLines123();

		// when the teacher adds four lines with new emails
		var response = teacher.post(PATH, request(lines(emails)));

		// then the response is 200 with created 1 and failed 3
		assertCounts(response, 1, 3);
		// and line 1 fails with STUDENT_LIMIT_REACHED and that errors entry
		assertFailed(response, 1, "STUDENT_LIMIT_REACHED");
		response.then().body("results[1].errors", equalTo(List.of(error("email", "STUDENT_LIMIT_REACHED"))));
		// and line 2 fails with its code and retryAfterSeconds 60
		assertFailed(response, 2, "PLAN_FORBIDDEN");
		response.then().body("results[2].retryAfterSeconds", equalTo(60));
		// and line 3 fails with INTERNAL_ERROR
		assertFailed(response, 3, "INTERNAL_ERROR");
		// and nothing is stored for lines 1 to 3
		for (int i = 1; i < 4; i++) {
			assertEquals(0, usersWithEmail(jdbc, emails[i]));
		}
		assertEquals(1, countRows("teacher_students"));
		// and line 0 is created
		assertCreated(response, 0, emails[0]);
		assertEquals(1, usersWithEmail(jdbc, emails[0]));
	}

	/** Lines 1 to 3 are refused before anything is stored: a 409, a 403 with a delay (a mock) and a 500. */
	private void refuseLines123() {
		StudentRegistrationService target = AopTestUtils
				.<StudentRegistrationService>getUltimateTargetObject(registration);
		ApiException forbidden = mock(ApiException.class);
		when(forbidden.status()).thenReturn(HttpStatus.FORBIDDEN);
		when(forbidden.code()).thenReturn("PLAN_FORBIDDEN");
		when(forbidden.retryAfterSeconds()).thenReturn(60L);
		AtomicInteger calls = new AtomicInteger();
		doAnswer(invocation -> switch (calls.getAndIncrement()) {
			case 1 -> throw ApiException.field(HttpStatus.CONFLICT, "STUDENT_LIMIT_REACHED", "email");
			case 2 -> throw forbidden;
			case 3 -> throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "SOME_SERVER_FAULT");
			default -> invocation.callRealMethod();
		}).when(target).register(any(), any(), any(), any(), any());
	}

	@Test
	@DisplayName("[student-enrolment/R18-S9] A teacher deactivated while the request runs gets 401")
	void aTeacherDeactivatedWhileTheRequestRunsGets401() {
		// given response mode and a logged-in teacher who is deactivated after the first line of a batch of three has
		// been created
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String first = "anna.r18s9@example.com";
		String second = "bea.r18s9@example.com";
		String third = "cora.r18s9@example.com";
		deactivateOnTheSecondLine(teacherId);

		// when the batch runs on
		var response = teacher.post(PATH, request(lines(first, second, third)));

		// then the response is 401 with code UNAUTHENTICATED
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and the student of the first line stays created
		assertEquals(1, usersWithEmail(jdbc, first));
		assertEquals(1, countRows("teacher_students"));
		// and the other lines create nothing
		assertEquals(0, usersWithEmail(jdbc, second));
		assertEquals(0, usersWithEmail(jdbc, third));
		// and no mail is queued for any line
		assertEquals(0, mailJobs());
	}

	/** Before the second line is registered, the teacher is deactivated by a separate, committed update. */
	private void deactivateOnTheSecondLine(UUID teacherId) {
		StudentRegistrationService target = AopTestUtils
				.<StudentRegistrationService>getUltimateTargetObject(registration);
		AtomicInteger calls = new AtomicInteger();
		doAnswer(invocation -> {
			if (calls.incrementAndGet() == 2) {
				jdbc.sql("update users set active = false where id = :id").param("id", teacherId).update();
			}
			return invocation.callRealMethod();
		}).when(target).register(any(), any(), any(), any(), any());
	}
}
