package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import com.teachdash.imports.support.ImportCropApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.media.support.LeakyStorageConfig;
import com.teachdash.media.support.LeakyStorageConfig.LeakyStorage;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R17-S10, with a media storage whose put fails with a message that holds the path. */
@Import(LeakyStorageConfig.class)
class ImportCropStorageLogTest extends ImportCropApiTest {

	@Autowired
	private LeakyStorage storage;

	@BeforeEach
	void resetStorage() {
		storage.reset();
	}

	@Test
	@DisplayName("[content-import/R17-S10] The log of a crop whose media write fails holds no storage key or path")
	void logOfAFailedWriteHoldsNoKeyOrPath() {
		// given a logged-in teacher A with a readable page and a media storage whose put fails naming the path
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		UUID id = createImport(teacherA, ImportFixtures.png(200, 200), "image/png", 200, 200).id();
		storage.failPut();
		try (LogCapture log = new LogCapture()) {
			// when teacher A crops the page
			Response response = crop(teacher, id, rect("0", "0", "0.5", "0.5"));

			// then the answer is 500 and nothing is stored
			assertProblem(response, 500, "INTERNAL_ERROR");
			assertNothingStored();
			// and the failure is logged with the class of the error
			String text = log.text();
			assertTrue(text.contains("media storage failed"), text);
			assertTrue(text.contains("FileSystemException"), text);
			// and no line holds the key of this write, its uuid or a path under the media root
			String key = storage.lastKey();
			assertNotNull(key);
			assertFalse(text.contains(key), text);
			assertFalse(text.contains(key.substring(key.lastIndexOf('/') + 1)), text);
			assertFalse(text.contains(mediaRoot().toString()), text);
		}
	}
}
