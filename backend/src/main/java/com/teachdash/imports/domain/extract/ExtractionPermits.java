package com.teachdash.imports.domain.extract;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

/**
 * The places of running extractions: {@value #PER_TEACHER} per teacher and {@code extract-max-concurrent} in all.
 * Counted in memory, per application instance.
 */
@Component
class ExtractionPermits {

	/** The places of one extraction; closing gives them back. */
	interface Permit extends AutoCloseable {

		@Override
		void close();
	}

	private static final int PER_TEACHER = 2;

	/** No exact time is knowable. */
	private static final long RETRY_AFTER_SECONDS = 30;

	/** Running extractions of each teacher who has one. */
	private final ConcurrentHashMap<UUID, Integer> running = new ConcurrentHashMap<>();

	private final Semaphore all;

	ExtractionPermits(ImportExtractProperties properties) {
		this.all = new Semaphore(properties.extractMaxConcurrent());
	}

	/** Takes a place of the teacher and then one of all, without waiting; both or none. */
	Permit acquire(UUID teacherId) {
		running.compute(teacherId, (id, count) -> {
			if (count == null) {
				return 1;
			}
			if (count >= PER_TEACHER) {
				throw ApiException.rateLimited(RETRY_AFTER_SECONDS);
			}
			return count + 1;
		});
		boolean taken = false;
		try {
			Permit permit = () -> {
				all.release();
				giveBack(teacherId);
			};
			if (!all.tryAcquire()) {
				throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "LLM_UNAVAILABLE");
			}
			taken = true;
			return permit;
		}
		finally {
			if (!taken) {
				giveBack(teacherId);
			}
		}
	}

	private void giveBack(UUID teacherId) {
		running.computeIfPresent(teacherId, (id, count) -> count == 1 ? null : count - 1);
	}
}
