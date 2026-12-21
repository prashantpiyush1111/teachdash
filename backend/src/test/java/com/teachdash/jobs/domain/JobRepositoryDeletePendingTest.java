package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

/** The delete of the pending jobs of one type for one recipient (accounts R22 and R23, design D2). */
class JobRepositoryDeletePendingTest extends JobTest {

	private UUID insert(String type, String status, String to) {
		JobRows.Spec spec = JobRows.job(type).status(status).payload("{\"to\":\"" + to + "\"}");
		if ("running".equals(status)) {
			spec.lockedUntil(Instant.now(clock).plus(Duration.ofMinutes(5)));
		}
		if ("done".equals(status)) {
			spec.finishedAt(Instant.now(clock));
		}
		return rows.insert(spec);
	}

	@Test
	@DisplayName("Queued and running jobs of the type for the address are deleted, ignoring case")
	void queuedAndRunningJobsForTheAddressAreDeletedIgnoringCase() {
		// given a queued, a running and an upper-case queued mail.send job for the address
		UUID queued = insert("mail.send", "queued", "old@example.com");
		UUID running = insert("mail.send", "running", "old@example.com");
		UUID upper = insert("mail.send", "queued", "OLD@example.com");

		// when the pending jobs of the type for the address are deleted
		int deleted = transaction
				.execute(status -> repository.deletePendingByRecipient("mail.send", "Old@Example.com"));

		// then three jobs are deleted and none is left
		assertEquals(3, deleted);
		assertFalse(rows.exists(queued));
		assertFalse(rows.exists(running));
		assertFalse(rows.exists(upper));
	}

	@Test
	@DisplayName("Other addresses, finished jobs and other types are untouched")
	void otherAddressesFinishedJobsAndOtherTypesAreUntouched() {
		// given a queued job to another address, a done and a failed job to the address, and an echo job to the address
		UUID other = insert("mail.send", "queued", "other@example.com");
		UUID done = insert("mail.send", "done", "old@example.com");
		UUID failed = insert("mail.send", "failed", "old@example.com");
		UUID echo = insert("echo", "queued", "old@example.com");
		UUID target = insert("mail.send", "queued", "old@example.com");

		// when the pending mail.send jobs for the address are deleted
		int deleted = transaction
				.execute(status -> repository.deletePendingByRecipient("mail.send", "old@example.com"));

		// then only the queued job to the address is deleted
		assertEquals(1, deleted);
		assertFalse(rows.exists(target));
		assertTrue(rows.exists(other));
		assertTrue(rows.exists(done));
		assertTrue(rows.exists(failed));
		assertTrue(rows.exists(echo));
	}
}
