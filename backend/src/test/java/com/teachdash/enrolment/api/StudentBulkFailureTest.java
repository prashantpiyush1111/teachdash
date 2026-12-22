package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.assertFailed;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static com.teachdash.enrolment.api.StudentBulk.usersWithEmail;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;

import com.teachdash.accounts.domain.PasswordLinkService;
import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** student-enrolment R17-S13: an unexpected failure of one line. The spy is reset by Spring after each test. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.teacher-mail.max=4",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class StudentBulkFailureTest extends SmtpModeTest {

	@MockitoSpyBean
	private PasswordLinkService links;

	/** The second call to queue a link mail fails, after the slot of the budget is taken. */
	private void failTheSecondLinkMail(String address) {
		PasswordLinkService target = AopTestUtils.<PasswordLinkService>getUltimateTargetObject(links);
		AtomicInteger calls = new AtomicInteger();
		doAnswer(invocation -> {
			if (calls.incrementAndGet() == 2) {
				throw new IllegalStateException("could not queue the link mail for " + address);
			}
			return invocation.callRealMethod();
		}).when(target).queueLinkMail(any(), any(), any(), any(), any());
	}

	@Test
	@DisplayName("[student-enrolment/R17-S13] An unexpected failure of one line fails only that line")
	void anUnexpectedFailureOfOneLineFailsOnlyThatLine() {
		// given smtp mode, a teacher budget of 4 per hour, a logged-in teacher and a failure whose message carries the
		// line's address while the link mail of the second line is queued
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String first = address("anna.r17s13");
		String second = address("bea.r17s13");
		String third = address("cora.r17s13");
		failTheSecondLinkMail(second);

		// when the teacher adds three lines with new emails, and then registers two students with new addresses
		// through POST /api/teacher/students
		Response response;
		Response singleOne;
		Response singleTwo;
		List<String> logLines;
		try (MailLogCapture capture = new MailLogCapture()) {
			response = teacher.post(PATH, request(lines(first, second, third)));
			singleOne = teacher.post("/api/teacher/students", teacherBody(address("dina.r17s13"), "en"));
			singleTwo = teacher.post("/api/teacher/students", teacherBody(address("eva.r17s13"), "en"));
			logLines = capture.allMessages();
		}

		// then the bulk response is 200 with created 2 and failed 1
		assertCounts(response, 2, 1);
		// and line 1 fails with INTERNAL_ERROR
		assertFailed(response, 1, "INTERNAL_ERROR");
		// and its entry has only index, email, status and code, with no text of the failure
		response.then().body("results[1].keySet()", containsInAnyOrder("index", "email", "status", "code"));
		// and no account or assignment exists for line 1
		assertEquals(0, usersWithEmail(jdbc, second));
		assertEquals(2 + 1, jdbc.sql("select count(*) from teacher_students where teacher_id = :teacher")
				.param("teacher", teacherId).query(Long.class).single());
		// and lines 0 and 2 are created and stored
		assertCreated(response, 0, first);
		assertCreated(response, 2, third);
		assertEquals(1, usersWithEmail(jdbc, first));
		assertEquals(1, usersWithEmail(jdbc, third));
		// and the first single registration is 201 and the second is 429 RATE_LIMITED, because the slot of line 1
		// stays spent
		singleOne.then().statusCode(201);
		assertMailThrottled(singleTwo);
		// and no log line written by the calls contains an email address, a link or a student's id
		List<UUID> ids = jdbc.sql("select id from users where role = 'STUDENT'").query(UUID.class).list();
		for (String line : logLines) {
			String lower = line.toLowerCase(Locale.ROOT);
			for (String email : List.of(first, second, third, "dina.r17s13", "eva.r17s13")) {
				assertFalse(
						lower.contains(email.substring(0, email.indexOf('@') < 0 ? email.length() : email.indexOf('@'))
								.toLowerCase(Locale.ROOT)),
						line);
			}
			assertFalse(lower.contains("token="), line);
			assertFalse(lower.contains("/set-password"), line);
			ids.forEach(id -> assertFalse(lower.contains(id.toString().toLowerCase(Locale.ROOT)), line));
		}
	}
}
