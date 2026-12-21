package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R3-S1 and R3-S2: deleting an import by hand. */
class ImportDeleteTest extends ImportApiTest {

	@Test
	@DisplayName("[content-import/R3-S1] The owner deletes an import and the quota is freed at once")
	void ownerDeletesAndTheQuotaIsFreed() {
		// given a logged-in teacher A whose imports hold 5000 bytes in 3 imports (the test limits)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow big = createImport(teacherA, ImportFixtures.png(10, 10, 2000), "image/png", 10, 10);
		ImportRow other = createImport(teacherA, ImportFixtures.png(10, 10, 2000), "image/png", 10, 10);
		ImportRow small = createImport(teacherA, ImportFixtures.png(10, 10, 1000), "image/png", 10, 10);

		// when teacher A deletes one import of 2000 bytes and then reads the limits and uploads a valid PNG of 100 bytes
		Response deleted = teacher.delete(IMPORTS + "/" + big.id());
		Response limits = teacher.get(IMPORTS + "/limits");
		Response uploaded = upload(teacher, "a.png", "image/png", ImportFixtures.png(10, 10, 100));
		Response deletedAgain = teacher.delete(IMPORTS + "/" + big.id());

		// then the delete is 204 with no body
		assertEquals(204, deleted.statusCode());
		assertEquals("", deleted.asString());
		// and the rows and the stored bytes of that import are gone, those of the others stay
		List<UUID> remaining = importRows().stream().map(ImportRow::id).toList();
		assertFalse(remaining.contains(big.id()));
		assertTrue(remaining.containsAll(List.of(other.id(), small.id())));
		assertEquals(0, pageRows().stream().filter(page -> page.importId().equals(big.id())).count());
		assertFalse(storedKeys().contains(big.storageKey()));
		assertTrue(storedKeys().containsAll(List.of(other.storageKey(), small.storageKey())));
		// and the limits show 3000 bytes and 2 imports used
		assertEquals(200, limits.statusCode());
		assertEquals(3000, limits.jsonPath().getLong("usedBytes"));
		assertEquals(2, limits.jsonPath().getInt("usedImports"));
		// and the upload is 201
		assertEquals(201, uploaded.statusCode());
		// and a second delete of the same id is 404
		assertEquals(404, deletedAgain.statusCode());
	}

	@Test
	@DisplayName("[content-import/R3-S2] Another teacher, an unknown id, an admin, a student and no session cannot delete")
	void othersCannotDelete() {
		// given an import I of teacher A, a logged-in teacher B, a logged-in admin, a logged-in student of teacher A
		// and a client with no session
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		createTeacher("b@example.com", "teacher-pass-1");
		UUID student = createStudent("s@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		ImportRow imported = createImport(teacherA, ImportFixtures.png(10, 10, 200), "image/png", 10, 10);
		TestClient teacherA2 = loggedInAs("a@example.com").withoutCsrfHeader();
		TestClient teacherB = loggedInAs("b@example.com");
		TestClient admin = loggedInAdmin();
		TestClient studentClient = loggedInAs("s@example.com");
		TestClient anonymous = newClient();
		String path = IMPORTS + "/" + imported.id();

		// when teacher B deletes I, a random unknown uuid and "not-a-uuid", the admin and the student delete I,
		// the client with no session deletes I, and teacher A deletes I without the CSRF header
		Response byB = teacherB.delete(path);
		Response unknown = teacherB.delete(IMPORTS + "/" + UUID.randomUUID());
		Response notAUuid = teacherB.delete(IMPORTS + "/not-a-uuid");
		Response byAdmin = admin.delete(path);
		Response byStudent = studentClient.delete(path);
		Response byAnonymous = anonymous.delete(path);
		Response withoutCsrf = teacherA2.delete(path);

		// then the responses are 404 NOT_FOUND, 404, 404, 403 FORBIDDEN, 403 FORBIDDEN, 401 UNAUTHENTICATED and
		// 403 CSRF_INVALID
		assertEquals(404, byB.statusCode());
		assertEquals("NOT_FOUND", byB.jsonPath().getString("code"));
		assertEquals(404, unknown.statusCode());
		assertEquals(404, notAUuid.statusCode());
		assertEquals(403, byAdmin.statusCode());
		assertEquals("FORBIDDEN", byAdmin.jsonPath().getString("code"));
		assertEquals(403, byStudent.statusCode());
		assertEquals("FORBIDDEN", byStudent.jsonPath().getString("code"));
		assertEquals(401, byAnonymous.statusCode());
		assertEquals("UNAUTHENTICATED", byAnonymous.jsonPath().getString("code"));
		assertEquals(403, withoutCsrf.statusCode());
		assertEquals("CSRF_INVALID", withoutCsrf.jsonPath().getString("code"));
		// and I keeps its rows and its bytes
		assertEquals(List.of(imported.id()), importRows().stream().map(ImportRow::id).toList());
		assertEquals(1, pageRows().size());
		assertEquals(List.of(imported.storageKey()), storedKeys());
	}
}
