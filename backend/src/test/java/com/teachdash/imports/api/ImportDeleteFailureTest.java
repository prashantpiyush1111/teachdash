package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.imports.support.ImportCleanupTestBase;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R3-S3 and R3-S4: a delete whose byte delete or row delete fails. */
class ImportDeleteFailureTest extends ImportCleanupTestBase {

	@Test
	@DisplayName("[content-import/R3-S3] A failed byte delete does not undo the delete, and the bytes are left for the sweep")
	void failedByteDeleteLeavesTheBytesForTheSweep() {
		// given a logged-in teacher A with an import and an import storage whose delete throws an IOException
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = importAged(teacherA, 200, Duration.ofMinutes(1));
		storage.failAllDeletes();

		// when teacher A deletes the import, and later the storage is repaired and a run happens after the grace
		Response deleted = teacher.delete(IMPORTS + "/" + imported.id());
		boolean rowsGone = !rowExists(imported.id()) && !pagesExist(imported.id());
		boolean bytesRemain = bytesExist(imported.storageKey());
		storage.reset();
		advance(Duration.ofDays(2));
		Throwable thrown = runCatching();

		// then the delete is 204 and the rows are gone while the bytes remain, no response is 500
		assertEquals(204, deleted.statusCode());
		assertTrue(rowsGone);
		assertTrue(bytesRemain);
		// and after the run the bytes are deleted
		assertNull(thrown);
		assertFalse(bytesExist(imported.storageKey()));
	}

	@Test
	@DisplayName("[content-import/R3-S4] A delete that fails in the database leaves the rows and the bytes")
	void failedRowDeleteLeavesRowsAndBytes() {
		// given a logged-in teacher A with an import and a database whose delete of the rows throws
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = importAged(teacherA, 200, Duration.ofMinutes(1));
		jdbc.sql("""
				create function import_files_refuse_delete() returns trigger language plpgsql as
				$$ begin raise exception 'Simulated delete failure'; end $$
				""").update();
		jdbc.sql("""
				create trigger import_files_refuse_delete before delete on import_files
				for each row execute function import_files_refuse_delete()
				""").update();
		try {
			// when teacher A deletes the import
			Response deleted = teacher.delete(IMPORTS + "/" + imported.id());
			Response read = teacher.get(IMPORTS + "/" + imported.id());

			// then the response is 500 with code INTERNAL_ERROR and no stack trace
			assertEquals(500, deleted.statusCode());
			assertEquals("INTERNAL_ERROR", deleted.jsonPath().getString("code"));
			assertFalse(deleted.asString().contains("Exception"));
			assertFalse(deleted.asString().contains("at com.teachdash"));
			// and the rows and the stored bytes of the import are unchanged
			assertEquals(List.of(imported.id()), importRows().stream().map(ImportRow::id).toList());
			assertEquals(1, pageRows().size());
			assertEquals(List.of(imported.storageKey()), storedKeys());
			// and the import is still readable
			assertEquals(200, read.statusCode());
		}
		finally {
			jdbc.sql("drop trigger import_files_refuse_delete on import_files").update();
			jdbc.sql("drop function import_files_refuse_delete()").update();
		}
	}
}
