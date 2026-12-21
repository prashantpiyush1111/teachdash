package com.teachdash.imports.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.imports.domain.ImportStorage;
import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/** Swaps the ImportStorage for one that records the keys of every write and delete; a test autowires it. */
@TestConfiguration(proxyBeanMethods = false)
public class RecordingImportStorageConfig {

	@Bean
	@Primary
	RecordingImportStorage recordingImportStorage(@Value("${teachdash.import.dir}") String dir) {
		return new RecordingImportStorage(new DiskFileStorage(dir));
	}

	public static class RecordingImportStorage extends ImportStorage {

		private final List<String> puts = new CopyOnWriteArrayList<>();
		private final List<String> deletes = new CopyOnWriteArrayList<>();

		RecordingImportStorage(FileStorage delegate) {
			super(delegate);
		}

		public List<String> puts() {
			return List.copyOf(puts);
		}

		public List<String> deletes() {
			return List.copyOf(deletes);
		}

		public void clear() {
			puts.clear();
			deletes.clear();
		}

		@Override
		public FileStorage.Stored put(String key, InputStream content) throws IOException {
			puts.add(key);
			return super.put(key, content);
		}

		@Override
		public void delete(String key) throws IOException {
			deletes.add(key);
			super.delete(key);
		}
	}
}
