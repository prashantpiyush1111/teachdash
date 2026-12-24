package com.teachdash.imports.domain;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.BrokenBarrierException;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;

import com.teachdash.common.ApiException;

class TeacherPlacesTest {

	private final TeacherPlaces places = new TeacherPlaces(2, 30);

	private final UUID teacher = UUID.randomUUID();

	private void assertRefused() {
		ApiException refusal = assertThrows(ApiException.class, () -> places.acquire(teacher));
		assertEquals("RATE_LIMITED", refusal.code());
	}

	@Test
	void aRefusedAcquireTakesAndGivesBackNothing() {
		TeacherPlaces.Place first = places.acquire(teacher);
		places.acquire(teacher);

		assertRefused();
		assertRefused();

		first.close();
		assertDoesNotThrow(() -> places.acquire(teacher));
		assertRefused();
	}

	@Test
	void aPlaceClosedTwiceFreesOnlyOne() {
		TeacherPlaces.Place first = places.acquire(teacher);
		places.acquire(teacher);

		first.close();
		first.close();

		assertDoesNotThrow(() -> places.acquire(teacher));
		assertRefused();
	}

	@Test
	void anotherTeacherIsNotAffected() {
		places.acquire(teacher);
		places.acquire(teacher);
		UUID other = UUID.randomUUID();

		assertDoesNotThrow(() -> places.acquire(other));
		assertDoesNotThrow(() -> places.acquire(other));
		assertRefused();
	}

	@Test
	void manyThreadsNeverHoldMoreThanTwoPlaces() throws Exception {
		int threads = 8;
		int rounds = 500;
		AtomicInteger held = new AtomicInteger();
		AtomicInteger mostHeld = new AtomicInteger();
		AtomicInteger admitted = new AtomicInteger();
		CyclicBarrier together = new CyclicBarrier(threads);
		ExecutorService pool = Executors.newFixedThreadPool(threads);
		try {
			List<Future<?>> workers = new ArrayList<>();
			for (int i = 0; i < threads; i++) {
				workers.add(pool.submit(() -> {
					for (int round = 0; round < rounds; round++) {
						oneRound(together, held, mostHeld, admitted);
					}
					return null;
				}));
			}
			for (Future<?> worker : workers) {
				worker.get(30, TimeUnit.SECONDS);
			}
		}
		finally {
			pool.shutdownNow();
		}

		// every round, all threads ask before any closes, so exactly two get a place
		assertEquals(2 * rounds, admitted.get());
		assertEquals(2, mostHeld.get());
		places.acquire(teacher);
		places.acquire(teacher);
		assertRefused();
		assertEquals(0, held.get());
	}

	private void oneRound(
			CyclicBarrier together,
			AtomicInteger held,
			AtomicInteger mostHeld,
			AtomicInteger admitted) throws InterruptedException, BrokenBarrierException, TimeoutException {
		together.await(10, TimeUnit.SECONDS);
		TeacherPlaces.Place place = null;
		try {
			place = places.acquire(teacher);
			admitted.incrementAndGet();
			mostHeld.accumulateAndGet(held.incrementAndGet(), Math::max);
		}
		catch (ApiException refused) {
			assertEquals("RATE_LIMITED", refused.code());
		}
		together.await(10, TimeUnit.SECONDS);
		if (place != null) {
			held.decrementAndGet();
			place.close();
		}
	}
}
