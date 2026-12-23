package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.FileSystemException;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/**
 * Swaps the FileStorage for one that remembers the key of the last put and can fail a put or a delete as a full or
 * read-only disk does: with a FileSystemException whose message is the path, which holds the key.
 */
@TestConfiguration(proxyBeanMethods = false)
public class LeakyStorageConfig {

	@Bean
	@Primary
	LeakyStorage leakyStorage(DiskFileStorage real, @Value("${teachdash.media.dir}") String root) {
		return new LeakyStorage(real, root);
	}

	public static final class LeakyStorage implements FileStorage {

		private final FileStorage real;
		private final String root;
		private volatile boolean failPut;
		private volatile boolean failDelete;
		private volatile String lastKey;

		LeakyStorage(FileStorage real, String root) {
			this.real = real;
			this.root = root;
		}

		public void reset() {
			failPut = false;
			failDelete = false;
			lastKey = null;
		}

		public void failPut() {
			failPut = true;
		}

		public void failDelete() {
			failDelete = true;
		}

		/** The key of the last put, null before the first one. */
		public String lastKey() {
			return lastKey;
		}

		@Override
		public Stored put(String key, InputStream content) throws IOException {
			lastKey = key;
			if (!failPut) {
				return real.put(key, content);
			}
			// The real put runs, so that it cleans up its temp file.
			return real.put(key, new InputStream() {

				@Override
				public int read() throws IOException {
					throw pathFailure(key);
				}
			});
		}

		@Override
		public InputStream open(String key, long offset, long length) throws IOException {
			return real.open(key, offset, length);
		}

		@Override
		public void delete(String key) throws IOException {
			if (failDelete) {
				throw pathFailure(key);
			}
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

		private FileSystemException pathFailure(String key) {
			return new FileSystemException(root + "/" + key, null, "No space left on device");
		}
	}
}
