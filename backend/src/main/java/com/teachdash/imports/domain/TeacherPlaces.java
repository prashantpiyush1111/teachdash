package com.teachdash.imports.domain;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import com.teachdash.common.ApiException;

/** Counted in memory, per application instance. */
public class TeacherPlaces {

	public interface Place extends AutoCloseable {

		@Override
		void close();
	}

	private final int perTeacher;
	private final long retryAfterSeconds;

	/** Taken places of each teacher who has one. */
	private final ConcurrentHashMap<UUID, Integer> taken = new ConcurrentHashMap<>();

	public TeacherPlaces(int perTeacher, long retryAfterSeconds) {
		this.perTeacher = perTeacher;
		this.retryAfterSeconds = retryAfterSeconds;
	}

	/** A place of the teacher, without waiting; 429 if the teacher has none free. */
	public Place acquire(UUID teacherId) {
		// Made before the count, so nothing can fail between taking the place and returning it.
		Place place = new Place() {
			private final AtomicBoolean closed = new AtomicBoolean();

			@Override
			public void close() {
				if (closed.compareAndSet(false, true)) {
					giveBack(teacherId);
				}
			}
		};
		taken.compute(teacherId, (id, count) -> {
			if (count == null) {
				return 1;
			}
			if (count >= perTeacher) {
				throw ApiException.rateLimited(retryAfterSeconds);
			}
			return count + 1;
		});
		return place;
	}

	private void giveBack(UUID teacherId) {
		taken.computeIfPresent(teacherId, (id, count) -> count == 1 ? null : count - 1);
	}
}
