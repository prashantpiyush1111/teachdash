package com.teachdash.imports.api;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.support.TestClient;

/** content-import R2-S4, second case: a run of the application with the retention of 2 days. */
@TestPropertySource(properties = "teachdash.import.retention=2d")
class ImportExpiryShortRetentionTest extends ImportApiTest {

	@Test
	@DisplayName("[content-import/R2-S4] The expiry is the creation time plus the retention in force at the read (2 days)")
	void expiryIsCreationPlusTwoDays() {
		// given an import created at a known time and a run of the application with the retention of 2 days
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(10, 10, 100), "image/png", 10, 10,
				ImportExpiryTest.CREATED);

		// when teacher A reads the import and the list
		// then expiresAt is createdAt plus 2 days in the detail and in the list alike
		ImportExpiryTest.assertExpiry(teacher, imported, Duration.ofDays(2));
	}
}
