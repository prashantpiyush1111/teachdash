package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.LeakyStorageConfig;
import com.teachdash.media.support.LeakyStorageConfig.LeakyStorage;
import com.teachdash.media.support.LogCapture;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * media-files R1-S11 and R4-S1: the warnings of an upload whose row is not saved hold no storage key or path. A
 * trigger refuses the insert at once, or, deferred, only at the commit.
 */
@Import(LeakyStorageConfig.class)
class MediaUploadLogTest extends MediaApiTest {

	private static final String AT_INSERT = "not deferrable";
	private static final String AT_COMMIT = "deferrable initially deferred";

	@Autowired
	private LeakyStorage storage;

	@BeforeEach
	void resetStorage() {
		storage.reset();
	}

	@AfterEach
	void dropTrigger() {
		jdbc.sql("drop trigger if exists media_files_refuse_insert on media_files").update();
		jdbc.sql("drop function if exists media_files_refuse_insert()").update();
	}

	@Test
	@DisplayName("[media-files/R1-S11] The warning of bytes that cannot be deleted holds no storage key or path")
	void failedDeleteOfALibraryUploadLogsNoKeyOrPath() {
		// given a logged-in teacher A, a refused row insert and a storage whose delete fails naming the path
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		refuseInserts(AT_INSERT);
		storage.failDelete();
		try (LogCapture log = new LogCapture()) {
			// when teacher A uploads a valid PNG
			Response response = uploadLibrary(teacher);

			// then the answer is 500 and one warning names the class of the delete error
			assertEquals(500, response.statusCode());
			assertOneWarning(log, "Could not delete", "FileSystemException");
			// and no line holds the key or the path
			assertNoKeyOrPath(log);
		}
	}

	@Test
	@DisplayName("[media-files/R1-S11] The warning of a failed commit of an upload holds no storage key or path")
	void failedCommitOfALibraryUploadLogsNoKeyOrPath() {
		// given a logged-in teacher A and a commit that fails
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		refuseInserts(AT_COMMIT);
		try (LogCapture log = new LogCapture()) {
			// when teacher A uploads a valid PNG
			Response response = uploadLibrary(teacher);

			// then the answer is 500 and one warning says the bytes are kept
			assertEquals(500, response.statusCode());
			assertOneWarning(log, "commit of the upload failed", "media file");
			// and no line holds the key or the path
			assertNoKeyOrPath(log);
		}
	}

	@Test
	@DisplayName("[media-files/R4-S1] The warning of answer bytes that cannot be deleted holds no storage key or path")
	void failedDeleteOfAnAnswerUploadLogsNoKeyOrPath() {
		// given a logged-in student of teacher A, a refused row insert and a storage whose delete fails
		TestClient student = studentOfATeacher();
		refuseInserts(AT_INSERT);
		storage.failDelete();
		try (LogCapture log = new LogCapture()) {
			// when the student uploads a valid WebM
			Response response = AnswerFiles.upload(student, RecordingFixtures.webm(200));

			// then the answer is 500 and one warning names the class of the delete error
			assertEquals(500, response.statusCode());
			assertOneWarning(log, "Could not delete", "FileSystemException");
			// and no line holds the key or the path
			assertNoKeyOrPath(log);
		}
	}

	@Test
	@DisplayName("[media-files/R4-S1] The warning of a failed commit of an answer upload holds no storage key or path")
	void failedCommitOfAnAnswerUploadLogsNoKeyOrPath() {
		// given a logged-in student of teacher A and a commit that fails
		TestClient student = studentOfATeacher();
		refuseInserts(AT_COMMIT);
		try (LogCapture log = new LogCapture()) {
			// when the student uploads a valid WebM
			Response response = AnswerFiles.upload(student, RecordingFixtures.webm(200));

			// then the answer is 500 and one warning says the bytes are kept
			assertEquals(500, response.statusCode());
			assertOneWarning(log, "commit of the upload failed", "media file");
			// and no line holds the key or the path
			assertNoKeyOrPath(log);
		}
	}

	private TestClient studentOfATeacher() {
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		assignStudent(teacherA, createStudent("s@example.com", "student-pass-1"));
		return loggedInAs("s@example.com");
	}

	private static Response uploadLibrary(TestClient teacher) {
		return teacher.postMultipart("/api/teacher/media", "file", "a.png", "image/png", MediaFixtures.png());
	}

	private void refuseInserts(String timing) {
		jdbc.sql("""
				create function media_files_refuse_insert() returns trigger language plpgsql as
				$$ begin raise exception 'refused by the test'; end $$
				""").update();
		jdbc.sql("create constraint trigger media_files_refuse_insert after insert on media_files " + timing
				+ " for each row execute function media_files_refuse_insert()").update();
	}

	private static void assertOneWarning(LogCapture log, String first, String second) {
		List<String> warnings = log.warnMessages("MediaService");
		assertEquals(1, warnings.size(), warnings.toString());
		assertTrue(warnings.get(0).contains(first), warnings.get(0));
		assertTrue(warnings.get(0).contains(second), warnings.get(0));
	}

	private void assertNoKeyOrPath(LogCapture log) {
		String key = storage.lastKey();
		assertNotNull(key);
		String text = log.text();
		assertFalse(text.contains(key), text);
		assertFalse(text.contains(key.substring(key.lastIndexOf('/') + 1)), text);
		assertFalse(text.contains(storageRoot().toString()), text);
	}
}
