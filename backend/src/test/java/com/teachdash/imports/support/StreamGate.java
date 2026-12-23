package com.teachdash.imports.support;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Holds the streams it wraps on their first read until {@link #release()}, and counts the streams that got there.
 * Every wait is bounded, so a test that forgets to release fails and does not hang.
 */
public final class StreamGate {

	private static final int WAIT_SECONDS = 10;

	private static final int HOLD_SECONDS = 30;

	private final Semaphore arrived = new Semaphore(0);

	private final CountDownLatch released = new CountDownLatch(1);

	public InputStream wrap(InputStream in) {
		return new Held(in);
	}

	/** True when one more stream is waiting at its first read; false after the timeout. */
	public boolean awaitReader() throws InterruptedException {
		return arrived.tryAcquire(WAIT_SECONDS, TimeUnit.SECONDS);
	}

	/** As {@link #awaitReader()}, but gives up as soon as the call that should read is over. */
	public boolean awaitReaderOf(Future<?> call) throws InterruptedException {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(WAIT_SECONDS);
		while (System.nanoTime() < deadline) {
			if (arrived.tryAcquire(20, TimeUnit.MILLISECONDS)) {
				return true;
			}
			if (call.isDone()) {
				return arrived.tryAcquire();
			}
		}
		return false;
	}

	/** True when one more stream arrives within the short time; for proving that none does. */
	public boolean anotherReaderWithin(long millis) throws InterruptedException {
		return arrived.tryAcquire(millis, TimeUnit.MILLISECONDS);
	}

	public void release() {
		released.countDown();
	}

	private final class Held extends FilterInputStream {

		private boolean passed;

		Held(InputStream in) {
			super(in);
		}

		private void hold() throws IOException {
			if (passed) {
				return;
			}
			passed = true;
			arrived.release();
			try {
				if (!released.await(HOLD_SECONDS, TimeUnit.SECONDS)) {
					throw new IOException("The held stream was never released");
				}
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new IOException(e);
			}
		}

		@Override
		public int read() throws IOException {
			hold();
			return super.read();
		}

		@Override
		public int read(byte[] buffer, int off, int len) throws IOException {
			hold();
			return super.read(buffer, off, len);
		}

		@Override
		public long skip(long n) throws IOException {
			hold();
			return super.skip(n);
		}

		@Override
		public long transferTo(OutputStream out) throws IOException {
			hold();
			return super.transferTo(out);
		}
	}
}
