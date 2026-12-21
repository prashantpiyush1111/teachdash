package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;

import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.media.domain.MediaCleanupService;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R1-S13, R1-S14 and R1-S22: teacher deletion, separation from media and students, and the log. */
class ImportIsolationAndLogTest extends ImportApiTest {

	@Autowired
	private MediaCleanupService mediaCleanup;

	@Test
	@DisplayName("[content-import/R1-S13] Deleting a teacher removes the rows of their imports")
	void deletingATeacherRemovesTheirImportRows() {
		// given teacher A with two imports and teacher B with one import, all stored
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createImport(teacherA, ImportFixtures.png(10, 10), "image/png", 10, 10);
		createImport(teacherA, ImportFixtures.png(11, 11), "image/png", 11, 11);
		ImportRow ofB = createImport(teacherB, ImportFixtures.png(12, 12), "image/png", 12, 12);
		TestClient teacherBClient = loggedInAs("b@example.com");
		List<String> keysBefore = storedKeys();

		// when teacher A is deleted in the database
		jdbc.sql("delete from users where id = :id").param("id", teacherA).update();

		// then the two import_files rows and their import_pages rows are gone, the rows of teacher B stay
		List<ImportRow> rows = importRows();
		assertEquals(1, rows.size());
		assertEquals(ofB.id(), rows.get(0).id());
		assertEquals(1, pageRows().size());
		assertEquals(ofB.id(), pageRows().get(0).importId());
		// and the bytes of all three imports stay in the import storage
		assertEquals(3, keysBefore.size());
		assertEquals(keysBefore, storedKeys());
		// and the import of teacher B is still read through the API
		assertEquals(200, teacherBClient.get(IMPORTS + "/" + ofB.id()).statusCode());
	}

	@Test
	@DisplayName("[content-import/R1-S14] An import is not a library file and is invisible to the media library and to students")
	void importIsNotALibraryFile() throws IOException {
		// given teacher A with a stored import I, one library file M, and a student of teacher A with an open lesson
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(10, 10, 400), "image/png", 10, 10);
		byte[] mediaBytes = ImportFixtures.png(12, 12, 300);
		MediaRowView library = libraryImage(teacherA, mediaBytes);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Pictures", 1);
		UUID part = createPart(teacherA, lesson, "Part", 1);
		UUID item = createItem(teacherA, part, "image", "{\"mediaId\":\"" + library.id() + "\"}", 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item)
				.param("media", library.id())
				.update();
		UUID student = createUser("STUDENT", "Anna", "anna@example.com", "student-pass-1", true);
		assignStudent(teacherA, student);
		assignCourse(course, student);
		jdbc.sql("insert into lesson_access (course_id, student_id, lesson_id, opened_at) values (:c, :s, :l, :t)")
				.param("c", course)
				.param("s", student)
				.param("l", lesson)
				.param("t", Timestamp.from(Instant.now(clock)))
				.update();
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("anna@example.com");

		// when teacher A reads the media limits and the import limits, both request GET /api/media/{I}
		Response mediaLimits = teacherClient.get("/api/teacher/media/limits");
		Response importLimits = teacherClient.get(IMPORTS + "/limits");
		Response byStudent = studentClient.get("/api/media/" + imported.id());
		Response byTeacher = teacherClient.get("/api/media/" + imported.id());
		// and the media cleanup grace has passed for all stored bytes and a media cleanup run happens
		Files.setLastModifiedTime(importRoot().resolve(imported.storageKey()),
				FileTime.from(Instant.now(clock).minus(Duration.ofDays(30))));
		testClock().advance(Duration.ofDays(8));
		mediaCleanup.run();

		// then no media_files or item_media row exists for I
		assertEquals(0, jdbc.sql("select count(*) from media_files where id = :id")
				.param("id", imported.id()).query(Long.class).single());
		assertEquals(0, jdbc.sql("select count(*) from item_media where media_id = :id")
				.param("id", imported.id()).query(Long.class).single());
		// and the media usedBytes is the size of M only, and both requests for GET /api/media/{I} are 404
		assertEquals(200, mediaLimits.statusCode());
		assertEquals(300, mediaLimits.jsonPath().getLong("usedBytes"));
		assertEquals(404, byStudent.statusCode());
		assertEquals(404, byTeacher.statusCode());
		// and the media cleanup run leaves the bytes of I in the import storage
		assertTrue(Files.exists(importRoot().resolve(imported.storageKey())));
		assertEquals(1, importRows().size());
		// and the import usedBytes is the size of I only
		assertEquals(200, importLimits.statusCode());
		assertEquals(400, importLimits.jsonPath().getLong("usedBytes"));
	}

	@Test
	@DisplayName("[content-import/R1-S22] The log of an upload and of a read holds ids, sizes and outcomes, no bytes, name, key or text")
	void logHoldsNoBytesNameKeyOrText() {
		// given a logged-in teacher A, a valid PNG, and the log output being captured
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] png = ImportFixtures.png(20, 10, 300);
		try (LogCapture log = new LogCapture()) {
			// when teacher A uploads the PNG with the file name "secret page.png", reads the import and its page image
			Response created = upload(teacher, "secret page.png", "image/png", png);
			String id = created.statusCode() == 201 ? created.jsonPath().getString("id") : UUID.randomUUID().toString();
			Response read = teacher.get(IMPORTS + "/" + id);
			Response image = teacher.get(IMPORTS + "/" + id + "/pages/1/image");
			// and then uploads an HTML page
			Response html = upload(teacher, "secret page.html", "image/png", ImportFixtures.html(200));

			// then the requests were answered as expected
			assertEquals(201, created.statusCode());
			assertEquals(200, read.statusCode());
			assertEquals(200, image.statusCode());
			assertEquals(415, html.statusCode());
			// and the captured log contains none of the file bytes in hexadecimal or base64
			String text = log.text();
			assertFalse(text.toLowerCase().contains(HexFormat.of().formatHex(Arrays.copyOf(png, 16))));
			assertFalse(text.contains(Base64.getEncoder().encodeToString(png)));
			assertFalse(text.contains(Base64.getEncoder().encodeToString(Arrays.copyOf(png, 15))));
			// and neither the file name, nor the storage key or its uuid
			assertFalse(text.contains("secret page"));
			String key = importRows().get(0).storageKey();
			assertFalse(text.contains(key));
			assertFalse(text.contains(key.substring(key.lastIndexOf('/') + 1)));
			// and no line contains a width or height key or the form 20x10
			assertFalse(Pattern.compile("(?i)\\b(width|height)\\b\\s*[=:]").matcher(text).find());
			assertFalse(text.contains("20x10"));
		}
	}

	private record MediaRowView(
			UUID id) {
	}

	/** A library image of the teacher written directly: bytes in the media storage and the media_files row. */
	private MediaRowView libraryImage(UUID teacherId, byte[] content) {
		UUID id = UUID.randomUUID();
		UUID name = UUID.randomUUID();
		String hex = name.toString().replace("-", "");
		String key = hex.substring(0, 2) + "/" + hex.substring(2, 4) + "/" + name;
		Path target = mediaRoot().resolve(key);
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, content);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		jdbc.sql("""
				insert into media_files (id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at)
				values (:id, :teacher, 'image', 'image/png', :size, :sha256, :key, :createdAt)
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.param("size", (long) content.length)
				.param("sha256", sha256Hex(content))
				.param("key", key)
				.param("createdAt", Timestamp.from(Instant.now(clock)))
				.update();
		return new MediaRowView(id);
	}

	@Value("${teachdash.media.dir}")
	private String mediaDir;

	private Path mediaRoot() {
		return Path.of(mediaDir);
	}
}
