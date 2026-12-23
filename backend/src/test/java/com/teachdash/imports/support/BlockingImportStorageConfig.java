package com.teachdash.imports.support;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.imports.domain.ImportStorage;
import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/**
 * Swaps the ImportStorage for one whose streams of a chosen key can be held on their first read, or can be made to
 * fail on close.
 */
@TestConfiguration(proxyBeanMethods = false)
public class BlockingImportStorageConfig {

	@Bean
	@Primary
	BlockingImportStorage blockingImportStorage(@Value("${teachdash.import.dir}") String dir) {
		return new BlockingImportStorage(new DiskFileStorage(dir));
	}

	public static class BlockingImportStorage extends ImportStorage {

		private volatile String heldKey;
		private volatile StreamGate gate;
		private volatile String unclosableKey;

		BlockingImportStorage(FileStorage delegate) {
			super(delegate);
		}

		/** The streams opened for this key from now on wait at the returned gate. */
		public StreamGate hold(String key) {
			gate = new StreamGate();
			heldKey = key;
			return gate;
		}

		/**
		 * The streams opened for this key from now on fail on every close, with a message that holds the key, as a
		 * storage message can.
		 */
		public void failCloseOf(String key) {
			unclosableKey = key;
		}

		public void reset() {
			StreamGate held = gate;
			if (held != null) {
				held.release();
			}
			heldKey = null;
			gate = null;
			unclosableKey = null;
		}

		@Override
		public InputStream open(String key, long offset, long length) throws IOException {
			InputStream in = key.equals(unclosableKey)
					? unclosable(super.open(key, offset, length), key)
					: super.open(key, offset, length);
			StreamGate held = gate;
			return held != null && key.equals(heldKey) ? held.wrap(in) : in;
		}

		private static InputStream unclosable(InputStream in, String key) {
			return new FilterInputStream(in) {
				@Override
				public void close() throws IOException {
					super.close();
					throw new IOException("Stale file handle: " + key);
				}
			};
		}
	}
}
