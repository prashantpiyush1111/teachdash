package com.teachdash.imports.support;

import java.io.IOException;
import java.io.InputStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.imports.domain.ImportStorage;
import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/** Swaps the ImportStorage for one whose streams of a chosen key can be held on their first read. */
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

		BlockingImportStorage(FileStorage delegate) {
			super(delegate);
		}

		/** The streams opened for this key from now on wait at the returned gate. */
		public StreamGate hold(String key) {
			gate = new StreamGate();
			heldKey = key;
			return gate;
		}

		public void reset() {
			StreamGate held = gate;
			if (held != null) {
				held.release();
			}
			heldKey = null;
			gate = null;
		}

		@Override
		public InputStream open(String key, long offset, long length) throws IOException {
			InputStream in = super.open(key, offset, length);
			StreamGate held = gate;
			return held != null && key.equals(heldKey) ? held.wrap(in) : in;
		}
	}
}
