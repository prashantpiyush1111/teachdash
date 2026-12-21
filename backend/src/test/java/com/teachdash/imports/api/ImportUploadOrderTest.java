package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.imports.support.RecordingImportStorageConfig;
import com.teachdash.imports.support.RecordingImportStorageConfig.RecordingImportStorage;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R1-S21, with an import storage that records every write. */
@Import(RecordingImportStorageConfig.class)
class ImportUploadOrderTest extends ImportApiTest {

	@Autowired
	private RecordingImportStorage storage;

	@BeforeEach
	void clearRecording() {
		storage.clear();
	}

	@Test
	@DisplayName("[content-import/R1-S21] The checks run in the order type, size, quota, and an over-quota upload is rejected before any write")
	void checksRunInOrderAndNothingIsWrittenBeforeThem() {
		// given a logged-in teacher A whose imports hold 4950 bytes, and an import storage that records every write
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		createImport(teacherA, new byte[4950], "image/png", 10, 10);
		storage.clear();
		List<String> keysBefore = storedKeys();

		// when teacher A uploads an HTML page of 1500 bytes, then a valid PNG of 1001 bytes, then a valid PNG of 101 bytes
		Response html = upload(teacher, "a.png", "image/png", ImportFixtures.html(1500));
		Response tooLarge = upload(teacher, "b.png", "image/png", ImportFixtures.png(20, 10, 1001));
		Response overQuota = upload(teacher, "c.png", "image/png", ImportFixtures.png(20, 10, 101));

		// then the first response is 415 UNSUPPORTED_FILE_TYPE (not 413)
		assertEquals(415, html.statusCode());
		assertEquals("UNSUPPORTED_FILE_TYPE", html.jsonPath().getString("code"));
		// and the second is 413 FILE_TOO_LARGE (not 409)
		assertEquals(413, tooLarge.statusCode());
		assertEquals("FILE_TOO_LARGE", tooLarge.jsonPath().getString("code"));
		// and the third is 409 IMPORT_QUOTA_EXCEEDED
		assertEquals(409, overQuota.statusCode());
		assertEquals("IMPORT_QUOTA_EXCEEDED", overQuota.jsonPath().getString("code"));
		// and the storage received no write and holds no temp file
		assertEquals(List.of(), storage.puts());
		assertEquals(keysBefore, storedKeys());
		assertEquals(List.of(), tempFiles());
	}
}
