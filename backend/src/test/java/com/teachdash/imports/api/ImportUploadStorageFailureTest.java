package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;

import com.teachdash.imports.support.FailingImportStorageConfig;
import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R1-S11, with an import storage whose put throws after some bytes. */
@Import(FailingImportStorageConfig.class)
class ImportUploadStorageFailureTest extends ImportApiTest {

	@Test
	@DisplayName("[content-import/R1-S11] A failed storage write leaves no row and no usage")
	void failedStorageWriteLeavesNothing() {
		// given a logged-in teacher A and an import storage whose put throws after some bytes
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] png = ImportFixtures.png(20, 10, 500);

		// when teacher A uploads a valid PNG
		Response response = upload(teacher, "a.png", "image/png", png);

		// then the response is 500 INTERNAL_ERROR without a stack trace, and nothing is left
		assertEquals(500, response.statusCode());
		assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"));
		assertFalse(response.asString().contains("Exception"));
		assertFalse(response.asString().contains("at com.teachdash"));
		assertEquals(0, countRows("import_files"));
		assertEquals(0, countRows("import_pages"));
		assertEquals(List.of(), storedKeys());
		assertEquals(List.of(), tempFiles());
		assertEquals(0, usedBytes(teacherA));
	}
}
