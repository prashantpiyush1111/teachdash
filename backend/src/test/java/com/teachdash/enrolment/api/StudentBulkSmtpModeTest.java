package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.createdId;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.doReturn;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.accounts.domain.MailDelivery;
import com.teachdash.accounts.domain.MailDeliveryProperties;
import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.mail.domain.MailMessage;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * student-enrolment R17-S1 and R17-S15: bulk adding in smtp mode with the default mail budget. The spy lets
 * R17-S15 run its second half in response mode; Spring resets it after each test.
 */
class StudentBulkSmtpModeTest extends SmtpModeTest {

	private static final String STUDENTS = "/api/teacher/students";

	@MockitoSpyBean
	private MailDeliveryProperties delivery;

	@Test
	@DisplayName("[student-enrolment/R17-S1] Lines are created and mailed in smtp mode")
	void linesAreCreatedAndMailedInSmtpMode() {
		// given smtp mode, a logged-in teacher and a budget that covers the lines
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String first = address("anna.r17s1");
		String second = address("bea.r17s1");

		// when the teacher adds two lines with new emails and the worker runs due jobs
		var response = teacher.post(PATH, request("UTC", "ru", lines(first, second)));
		worker.runDue();

		// then the response is 200 with created 2, failed 0 and results in request order
		assertCounts(response, 2, 0);
		assertCreated(response, 0, first);
		assertCreated(response, 1, second);
		// and each created entry has id and mailedTo
		response.then()
				.body("results[0].mailedTo", equalTo(first))
				.body("results[1].mailedTo", equalTo(second))
				.body("results[0]", not(hasKey("setPasswordLink")))
				.body("results[1]", not(hasKey("setPasswordLink")));
		// and one mail is sent to each address in the student's native language
		for (String email : List.of(first, second)) {
			assertEquals(1, sender.sentTo(email).size(), email);
			MailMessage mail = sender.sentTo(email).get(0);
			assertTrue(hasCyrillic(mail.subject()), mail.subject());
			assertTrue(hasCyrillic(mail.body()), mail.body());
			assertTrue(linkIn(mail).startsWith(SET_PASSWORD_PREFIX), mail.body());
		}
		// and both students are in the teacher's list
		teacher.get(STUDENTS).then().statusCode(200)
				.body("items.id", hasItems(createdId(response, 0), createdId(response, 1)));
	}

	@Test
	@DisplayName("[student-enrolment/R17-S15] No log line carries an address or a link")
	void noLogLineCarriesAnAddressOrALink() {
		// given a logged-in teacher
		createTeacher("a@example.com", "teacher-pass-1");
		createAdmin("admin@example.com", "admin-password-1");
		TestClient teacher = loggedInAs("a@example.com");
		String smtpFirst = address("anna.r17s15");
		String smtpSecond = address("bea.r17s15");
		String responseFirst = address("cora.r17s15");
		String responseSecond = address("dina.r17s15");

		// when the teacher adds lines that are created and lines that fail, in response mode and in smtp mode
		List<String> lines;
		Response smtp;
		Response response;
		try (MailLogCapture capture = new MailLogCapture()) {
			smtp = teacher.post(PATH, request(lines(smtpFirst, smtpSecond, "admin@example.com", "not-an-email")));
			doReturn(MailDelivery.RESPONSE).when(delivery).delivery();
			response = teacher
					.post(PATH, request(lines(responseFirst, responseSecond, "admin@example.com", "not-an-email")));
			lines = capture.allMessages();
		}

		// then both calls created two lines and failed two
		assertCounts(smtp, 2, 2);
		assertCounts(response, 2, 2);
		// and no log line written by the calls contains an email address, a link or a student's id
		List<UUID> ids = jdbc.sql("select id from users where role = 'STUDENT'").query(UUID.class).list();
		assertEquals(4, ids.size());
		for (String line : lines) {
			String lower = line.toLowerCase(Locale.ROOT);
			for (String email : List.of(smtpFirst, smtpSecond, responseFirst, responseSecond)) {
				assertFalse(lower.contains(email.substring(0, email.indexOf('@')).toLowerCase(Locale.ROOT)), line);
			}
			assertFalse(lower.contains("admin@example.com"), line);
			assertFalse(lower.contains("not-an-email"), line);
			assertFalse(lower.contains("token="), line);
			assertFalse(lower.contains("/set-password"), line);
			ids.forEach(id -> assertFalse(lower.contains(id.toString().toLowerCase(Locale.ROOT)), line));
		}
	}
}
