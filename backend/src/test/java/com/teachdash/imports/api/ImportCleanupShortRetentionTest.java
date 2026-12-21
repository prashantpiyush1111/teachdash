package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.imports.support.ImportCleanupTestBase;

/** content-import R3-S13, first case: a run of the application with the retention of 2 days. */
@TestPropertySource(properties = "teachdash.import.retention=2d")
class ImportCleanupShortRetentionTest extends ImportCleanupTestBase {

	@Test
	@DisplayName("[content-import/R3-S13] The configured retention of 2 days decides what a run deletes")
	void configuredRetentionDecidesWhatIsDeleted() {
		// given the retention "2d" and imports 2 days and 1 minute old and 1 day old
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow old = importAged(teacherA, 100, Duration.ofDays(2).plusMinutes(1));
		ImportRow young = importAged(teacherA, 100, Duration.ofDays(1));

		// when a run happens
		cleanup.run();

		// then the older import is deleted and the younger stays
		assertFalse(rowExists(old.id()));
		assertFalse(bytesExist(old.storageKey()));
		assertTrue(rowExists(young.id()));
		assertTrue(bytesExist(young.storageKey()));
	}
}
