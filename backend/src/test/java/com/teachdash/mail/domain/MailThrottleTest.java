package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;
import com.teachdash.mail.support.MailTest;

/** mail R3-S4, R3-S5 and R3-S9 to R3-S12: five mails an hour to one address, three of them from teachers. */
class MailThrottleTest extends MailTest {

	@Test
	@DisplayName("[mail/R3-S4] The sixth mail to one address within an hour is refused with 429 and writes no job")
	void sixthMailIsRefused() {
		// given
		String anna = address("anna");
		String ben = address("ben");
		for (int i = 0; i < 5; i++) {
			enqueueHello(anna);
		}
		testClock().advance(Duration.ofMinutes(10));

		// when
		ApiException refused = refusalOf(anna.toUpperCase());
		enqueueHello(ben);

		// then
		assertNotNull(refused);
		assertEquals(HttpStatus.TOO_MANY_REQUESTS, refused.status());
		assertEquals("RATE_LIMITED", refused.code());
		assertEquals(3000L, refused.retryAfterSeconds());
		assertEquals(5, jobsFor(anna).size());
		assertEquals(0, jobsFor(anna.toUpperCase()).size());
		assertEquals(1, jobsFor(ben).size());
		assertEquals(6, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R3-S5] The throttle window ends after an hour")
	void windowEndsAfterAnHour() {
		// given
		String to = address("anna");
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}
		ApiException sixth = refusalOf(to);

		// when
		testClock().advance(Duration.ofHours(1).minusSeconds(1));
		ApiException early = refusalOf(to);
		testClock().advance(Duration.ofSeconds(1));
		ApiException afterWindow = refusalOf(to);
		ApiException secondInNewWindow = refusalOf(to);
		for (int i = 0; i < 3; i++) {
			enqueueHello(to);
		}
		ApiException sixthInNewWindow = refusalOf(to);

		// then
		assertNotNull(sixth);
		assertNotNull(early);
		assertEquals(1L, early.retryAfterSeconds());
		assertNull(afterWindow);
		assertNull(secondInNewWindow);
		assertNotNull(sixthInNewWindow);
		assertEquals(3600L, sixthInNewWindow.retryAfterSeconds());
		assertEquals(10, jobsFor(to).size());
	}

	@Test
	@DisplayName("[mail/R3-S9] A teacher's fourth mail to one address in an hour is refused while admin mail still gets its slots")
	void fourthTeacherMailIsRefusedAdminMailStillGetsItsSlots() {
		// given
		String anna = address("anna");
		teacherMails(anna, 3);
		testClock().advance(Duration.ofMinutes(10));

		// when
		ApiException fourthTeacher = refusalOf(anna, MailOrigin.TEACHER);
		ApiException firstAdmin = refusalOf(anna, MailOrigin.ADMIN);
		ApiException secondAdmin = refusalOf(anna, MailOrigin.ADMIN);
		ApiException thirdAdmin = refusalOf(anna, MailOrigin.ADMIN);

		// then
		assertNotNull(fourthTeacher);
		assertEquals(HttpStatus.TOO_MANY_REQUESTS, fourthTeacher.status());
		assertEquals("RATE_LIMITED", fourthTeacher.code());
		assertEquals(3000L, fourthTeacher.retryAfterSeconds());
		assertNull(firstAdmin);
		assertNull(secondAdmin);
		assertNotNull(thirdAdmin);
		assertEquals("RATE_LIMITED", thirdAdmin.code());
		assertEquals(5, jobsFor(anna).size());
		assertEquals(5, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R3-S10] Admin mails count toward the total that limits a teacher")
	void adminMailsCountTowardTheTotalThatLimitsATeacher() {
		// given
		String anna = address("anna");
		for (int i = 0; i < 4; i++) {
			enqueueHello(anna, MailOrigin.ADMIN);
		}
		testClock().advance(Duration.ofMinutes(30));

		// when
		ApiException fifth = refusalOf(anna, MailOrigin.TEACHER);
		ApiException sixthTeacher = refusalOf(anna, MailOrigin.TEACHER);
		ApiException sixthAdmin = refusalOf(anna, MailOrigin.ADMIN);

		// then
		assertNull(fifth);
		assertNotNull(sixthTeacher);
		assertEquals("RATE_LIMITED", sixthTeacher.code());
		assertEquals(1800L, sixthTeacher.retryAfterSeconds());
		assertNotNull(sixthAdmin);
		assertEquals("RATE_LIMITED", sixthAdmin.code());
		assertEquals(1800L, sixthAdmin.retryAfterSeconds());
		assertEquals(5, jobsFor(anna).size());
		assertEquals(5, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R3-S11] The window end resets the total and the teacher count")
	void windowEndResetsTheTotalAndTheTeacherCount() {
		// given
		String anna = address("anna");
		teacherMails(anna, 3);
		enqueueHello(anna, MailOrigin.ADMIN);
		enqueueHello(anna, MailOrigin.ADMIN);
		ApiException refusedInFirstWindow = refusalOf(anna, MailOrigin.TEACHER);

		// when
		testClock().advance(Duration.ofHours(1).minusSeconds(1));
		ApiException early = refusalOf(anna, MailOrigin.TEACHER);
		testClock().advance(Duration.ofSeconds(1));
		ApiException[] newWindowTeacher = {
				refusalOf(anna, MailOrigin.TEACHER),
				refusalOf(anna, MailOrigin.TEACHER),
				refusalOf(anna, MailOrigin.TEACHER)
		};
		ApiException fourthTeacherBeforeAdmin = refusalOf(anna, MailOrigin.TEACHER);
		ApiException[] newWindowAdmin = {
				refusalOf(anna, MailOrigin.ADMIN),
				refusalOf(anna, MailOrigin.ADMIN)
		};
		ApiException fourthTeacher = refusalOf(anna, MailOrigin.TEACHER);

		// then
		assertNotNull(refusedInFirstWindow);
		assertNotNull(early);
		assertEquals(1L, early.retryAfterSeconds());
		for (ApiException accepted : newWindowTeacher) {
			assertNull(accepted);
		}
		assertNotNull(fourthTeacherBeforeAdmin);
		for (ApiException accepted : newWindowAdmin) {
			assertNull(accepted);
		}
		assertNotNull(fourthTeacher);
		assertEquals("RATE_LIMITED", fourthTeacher.code());
		assertEquals(10, jobsFor(anna).size());
	}

	@Test
	@DisplayName("[mail/R3-S12] The address is compared case-insensitively for the teacher count and a refused teacher mail uses no slot")
	void teacherCountIsCaseInsensitiveAndARefusalUsesNoSlot() {
		// given
		String anna = address("anna").toLowerCase();
		String ben = address("ben");
		enqueueHello(anna, MailOrigin.TEACHER);
		enqueueHello(anna.toUpperCase(), MailOrigin.TEACHER);
		enqueueHello(anna.substring(0, 1).toUpperCase() + anna.substring(1), MailOrigin.TEACHER);
		String mixed = anna.toUpperCase().substring(0, 2) + anna.substring(2);

		// when
		ApiException refusedMixed = refusalOf(mixed, MailOrigin.TEACHER);
		ApiException benMail = refusalOf(ben, MailOrigin.TEACHER);
		ApiException firstAdmin = refusalOf(anna, MailOrigin.ADMIN);
		ApiException secondAdmin = refusalOf(anna, MailOrigin.ADMIN);
		ApiException sixthAdmin = refusalOf(anna, MailOrigin.ADMIN);
		ApiException sixthTeacher = refusalOf(anna, MailOrigin.TEACHER);
		int jobsInFirstWindow = mailJobs().size();
		testClock().advance(Duration.ofHours(1));
		ApiException[] newWindow = {
				refusalOf(anna, MailOrigin.TEACHER),
				refusalOf(anna, MailOrigin.TEACHER),
				refusalOf(anna, MailOrigin.TEACHER)
		};
		ApiException fourthTeacher = refusalOf(anna, MailOrigin.TEACHER);

		// then
		assertNotNull(refusedMixed);
		assertEquals(HttpStatus.TOO_MANY_REQUESTS, refusedMixed.status());
		assertEquals("RATE_LIMITED", refusedMixed.code());
		assertEquals(0, jobsFor(mixed).size());
		assertNull(benMail);
		assertEquals(1, jobsFor(ben).size());
		assertNull(firstAdmin);
		assertNull(secondAdmin);
		assertNotNull(sixthAdmin);
		assertEquals("RATE_LIMITED", sixthAdmin.code());
		assertNotNull(sixthTeacher);
		assertEquals(6, jobsInFirstWindow);
		for (ApiException accepted : newWindow) {
			assertNull(accepted);
		}
		assertNotNull(fourthTeacher);
		assertEquals(9, mailJobs().size());
	}

	private void teacherMails(String to, int count) {
		for (int i = 0; i < count; i++) {
			enqueueHello(to, MailOrigin.TEACHER);
		}
	}

	private ApiException refusalOf(String to, MailOrigin origin) {
		try {
			enqueueHello(to, origin);
			return null;
		}
		catch (ApiException refused) {
			return refused;
		}
	}

	private ApiException refusalOf(String to) {
		try {
			enqueueHello(to);
			return null;
		}
		catch (ApiException refused) {
			return refused;
		}
	}
}
