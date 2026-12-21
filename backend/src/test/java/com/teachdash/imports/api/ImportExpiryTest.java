package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R2-S4, first case: the default retention of 14 days. */
class ImportExpiryTest extends ImportApiTest {

	static final Instant CREATED = Instant.parse("2030-03-01T10:00:00Z");

	static void assertExpiry(TestClient teacher, ImportRow imported, Duration retention) {
		Response detail = teacher.get(IMPORTS + "/" + imported.id());
		Response list = teacher.get(IMPORTS);
		assertEquals(200, detail.statusCode());
		assertEquals(200, list.statusCode());
		assertEquals(imported.createdAt().plus(retention), instant(detail.jsonPath().getString("expiresAt")));
		assertEquals(imported.createdAt().plus(retention), instant(list.jsonPath().getString("items[0].expiresAt")));
		assertEquals(imported.createdAt(), instant(detail.jsonPath().getString("createdAt")));
	}

	private static Instant instant(String text) {
		return OffsetDateTime.parse(text).toInstant();
	}

	@Test
	@DisplayName("[content-import/R2-S4] The expiry is the creation time plus the retention in force at the read (14 days)")
	void expiryIsCreationPlusFourteenDays() {
		// given an import created at a known time and the retention of 14 days
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(10, 10, 100), "image/png", 10, 10, CREATED);

		// when teacher A reads the import and the list
		// then expiresAt is createdAt plus 14 days in the detail and in the list alike
		assertExpiry(teacher, imported, Duration.ofDays(14));
	}
}
