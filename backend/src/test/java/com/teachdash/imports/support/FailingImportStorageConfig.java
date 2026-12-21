package com.teachdash.imports.support;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.imports.domain.ImportStorage;
import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/** Swaps the ImportStorage for one whose put fails after some bytes were read, so the real put must clean up. */
@TestConfiguration(proxyBeanMethods = false)
public class FailingImportStorageConfig {

	static final int FAIL_AFTER_BYTES = 40;

	@Bean
	@Primary
	ImportStorage failingPutImportStorage(@Value("${teachdash.import.dir}") String dir) {
		DiskFileStorage real = new DiskFileStorage(dir);
		return new ImportStorage(new FileStorage() {

			@Override
			public Stored put(String key, InputStream content) throws IOException {
				return real.put(key, new FailingAfter(content, FAIL_AFTER_BYTES));
			}

			@Override
			public InputStream open(String key, long offset, long length) throws IOException {
				return real.open(key, offset, length);
			}

			@Override
			public void delete(String key) throws IOException {
				real.delete(key);
			}

			@Override
			public boolean exists(String key) {
				return real.exists(key);
			}

			@Override
			public Stream<StoredObject> list() throws IOException {
				return real.list();
			}
		});
	}

	private static final class FailingAfter extends FilterInputStream {

		private int remaining;

		FailingAfter(InputStream in, int limit) {
			super(in);
			this.remaining = limit;
		}

		@Override
		public int read() throws IOException {
			failIfExhausted();
			int value = super.read();
			if (value >= 0) {
				remaining--;
			}
			return value;
		}

		@Override
		public int read(byte[] buffer, int offset, int length) throws IOException {
			failIfExhausted();
			int read = super.read(buffer, offset, Math.min(length, remaining));
			if (read > 0) {
				remaining -= read;
			}
			return read;
		}

		private void failIfExhausted() throws IOException {
			if (remaining <= 0) {
				throw new IOException("Simulated failure while writing");
			}
		}
	}
}
