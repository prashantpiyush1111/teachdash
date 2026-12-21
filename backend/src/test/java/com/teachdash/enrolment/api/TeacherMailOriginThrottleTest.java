package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.mail.domain.MailOrigin;
import com.teachdash.support.TestClient;

/** mail R3-S13 to R3-S15: a recipient gets at most 3 teacher-triggered mails an hour, admin mail keeps its slots. */
class TeacherMailOriginThrottleTest extends SmtpModeTest {

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private long studentsWithEmail(String email) {
		return jdbc.sql("select count(*) from users where role = 'STUDENT' and lower(email) = lower(:email)")
				.param("email", email)
				.query(Long.class)
				.single();
	}

	private long assignmentsOf(UUID studentId) {
		return jdbc.sql("select count(*) from teacher_students where student_id = :id")
				.param("id", studentId)
				.query(Long.class)
				.single();
	}

	@Test
	@DisplayName("[mail/R3-S13] A teacher's fourth link mail to one student address is 429 and an admin mail to it is still accepted")
	void fourthTeacherLinkMailIsRefusedAndAdminMailIsAccepted() {
		// given smtp mode, a student assigned to teacher A, and three reset-link requests by teacher A answered 202
		TestClient teacher = teacher();
		TestClient admin = loggedInAdmin();
		String email = address("student.r3s13");
		UUID student = createStudent(email, "old-password-1", "en");
		assignStudent(teacherId, student);
		String resetLink = "/api/teacher/students/" + student + "/reset-link";
		for (int i = 0; i < 3; i++) {
			teacher.post(resetLink).then().statusCode(202).body("mailedTo", equalTo(email));
			testClock().advance(Duration.ofSeconds(1));
		}
		worker.runDue();
		String third = linkOfMail(email, 2);
		long tokensBefore = tokenCount(student);

		// when teacher A requests a fourth reset link, the third link is used, then the admin requests a reset link
		var fourth = teacher.post(resetLink);
		worker.runDue();
		long tokensAfterFourth = tokenCount(student);
		int sentAfterFourth = sender.sentTo(email).size();
		var thirdUsed = setPassword(third, "third-password-1");
		var adminResponse = admin.post("/api/admin/users/" + student + "/reset-link");
		worker.runDue();

		// then the fourth response is 429 with code RATE_LIMITED and a Retry-After header
		assertMailThrottled(fourth);
		// and no new link is stored, the third link still sets the password, and no mail is sent for the fourth
		assertEquals(tokensBefore, tokensAfterFourth);
		assertEquals(3, sentAfterFourth);
		thirdUsed.then().statusCode(200);
		// and the admin's response is 202 with mailedTo and one mail is sent
		adminResponse.then().statusCode(202).body("mailedTo", equalTo(email));
		assertEquals(4, sender.sentTo(email).size());
	}

	@Test
	@DisplayName("[mail/R3-S14] A teacher registering a student is limited to 3 mails and an admin creating a teacher is not")
	void teacherRegistrationIsLimitedAndAdminCreationIsNot() {
		// given smtp mode, a logged-in teacher A and a new address with three teacher-triggered mails enqueued
		TestClient teacher = teacher();
		TestClient admin = loggedInAdmin();
		String email = address("anna.r3s14");
		for (int i = 0; i < 3; i++) {
			enqueueHello(email, MailOrigin.TEACHER);
		}

		// when teacher A registers a student with that address, then an admin creates a teacher with it
		var registered = teacher.post("/api/teacher/students", teacherBody(email, "en"));
		long studentsAfterRegistration = studentsWithEmail(email);
		var created = admin.post("/api/admin/teachers", teacherBody(email, "en"));
		worker.runDue();

		// then the registration is 429 with code RATE_LIMITED and a Retry-After header and no account is created
		assertMailThrottled(registered);
		assertEquals(0, studentsAfterRegistration);
		// and the admin's creation is 201 with mailedTo and a set-password mail is sent
		created.then().statusCode(201).body("mailedTo", equalTo(email));
		long setPasswordMails = sender.sentTo(email).stream()
				.filter(mail -> linkIn(mail).startsWith(SET_PASSWORD_PREFIX))
				.count();
		assertEquals(1, setPasswordMails);
	}

	@Test
	@DisplayName("[mail/R3-S15] A teacher assigning an existing student counts as a teacher mail")
	void assigningAnExistingStudentCountsAsATeacherMail() {
		// given smtp mode, a logged-in teacher A, a student with no password and no teacher, with an unused
		// set-password link issued by an admin, and three teacher-triggered mails enqueued to the student's address
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String email = address("nina.r3s15");
		UUID student = createUser("STUDENT", "Nina", email, null, true);
		String adminToken = createToken(student, "SET_PASSWORD", false, adminId);
		for (int i = 0; i < 3; i++) {
			enqueueHello(email, MailOrigin.TEACHER);
		}

		// when teacher A registers a student with the student's address, then an admin-triggered mail is enqueued
		var registered = teacher.post("/api/teacher/students", teacherBody(email, "en"));
		enqueueHello(email, MailOrigin.ADMIN);
		worker.runDue();

		// then the registration is 429 with code RATE_LIMITED and a Retry-After header
		assertMailThrottled(registered);
		// and the student is not assigned, no new link is stored and the admin's link still sets the password
		assertEquals(0, assignmentsOf(student));
		assertEquals(1, tokenCount(student));
		newClient().post("/api/password-links", java.util.Map.of("token", adminToken, "password", "admin-password-1"))
				.then().statusCode(200);
		// and the admin-triggered mail is accepted: three teacher mails and this one are queued, no link mail
		assertEquals(4, jobsFor(email).size());
	}
}
