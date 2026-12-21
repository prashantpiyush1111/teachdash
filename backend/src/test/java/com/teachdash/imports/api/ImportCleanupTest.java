package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.imports.support.ImportCleanupTestBase;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R3-S5 to R3-S11 and the default retention of R3-S13, at service level on the test clock. */
class ImportCleanupTest extends ImportCleanupTestBase {

	/** The advisory lock key of MediaCleanupService, copied: the import run must not take it. */
	private static final long MEDIA_LOCK_KEY = 7_203_411_562_001L;

	@Autowired
	private DataSource dataSource;

	@Test
	@DisplayName("[content-import/R3-S5] A run deletes imports older than the retention, and exactly as old stays")
	void runDeletesImportsOlderThanTheRetention() {
		// given the retention of 14 days, teacher A with imports U1 and U2 created at the same time, an active
		// teacher B and a deactivated teacher C each with one import created at that time, and a younger import Y
		// of teacher A created 1 day later
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID teacherC = createUser("TEACHER", "Teacher", "c@example.com", "teacher-pass-1", false);
		Instant created = Instant.now(clock);
		ImportRow u1 = importCreatedAt(teacherA, 100, created);
		ImportRow u2 = importCreatedAt(teacherA, 100, created);
		ImportRow b = importCreatedAt(teacherB, 100, created);
		ImportRow c = importCreatedAt(teacherC, 100, created);
		ImportRow y = importCreatedAt(teacherA, 100, created.plus(Duration.ofDays(1)));
		List<ImportRow> old = List.of(u1, u2, b, c);

		// when a run happens at creation plus exactly 14 days, another at creation plus 14 days and 1 second,
		// and a third at creation of Y plus 14 days and 1 second
		advance(RETENTION);
		cleanup.run();
		List<UUID> afterFirst = importRows().stream().map(ImportRow::id).toList();
		List<String> keysAfterFirst = storedKeys();
		advance(Duration.ofSeconds(1));
		cleanup.run();
		List<UUID> afterSecond = importRows().stream().map(ImportRow::id).toList();
		List<String> keysAfterSecond = storedKeys();
		boolean pagesOfOldGone = old.stream().noneMatch(row -> pagesExist(row.id()));
		advance(Duration.ofDays(1));
		cleanup.run();

		// then after the first run all rows and bytes exist
		assertEquals(5, afterFirst.size());
		assertEquals(5, keysAfterFirst.size());
		// and after the second run the rows and bytes of U1, U2 and of the imports of teachers B and C are gone and Y stays
		assertEquals(List.of(y.id()), afterSecond);
		assertEquals(List.of(y.storageKey()), keysAfterSecond);
		assertTrue(pagesOfOldGone);
		// and after the third run Y is gone too
		assertEquals(0, importRows().size());
		assertEquals(0, pageRows().size());
		assertEquals(List.of(), storedKeys());
	}

	@Test
	@DisplayName("[content-import/R3-S6] A run frees the quota at once")
	void runFreesTheQuota() {
		// given teacher A whose imports hold 5000 bytes (the test quota) older than the retention
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		importAged(teacherA, 2000, Duration.ofDays(15));
		importAged(teacherA, 2000, Duration.ofDays(15));
		importAged(teacherA, 1000, Duration.ofDays(15));

		// when a run happens and teacher A then reads the limits and uploads a valid PNG
		cleanup.run();
		Response limits = teacher.get(IMPORTS + "/limits");
		Response uploaded = upload(teacher, "a.png", "image/png", ImportFixtures.png(10, 10, 100));

		// then the limits show usedBytes 0 and usedImports 0
		assertEquals(200, limits.statusCode());
		assertEquals(0, limits.jsonPath().getLong("usedBytes"));
		assertEquals(0, limits.jsonPath().getInt("usedImports"));
		// and the upload is 201
		assertEquals(201, uploaded.statusCode());
	}

	@Test
	@DisplayName("[content-import/R3-S7] A run deletes stored bytes that have no row once old, and leaves the rest")
	void runDeletesOldBytesWithoutRow() throws Exception {
		// given the stored bytes of an import with a row, bytes K1 with no row written 2 days ago, bytes K2 with no
		// row written 1 minute ago, the grace of 1 day, an upload-abc.tmp file written 2 days ago and another written
		// 1 minute ago, old files at keys outside the pattern, and old bytes in the media storage with no row
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow kept = importAged(teacherA, 100, Duration.ofMinutes(5));
		String k1 = bytesWithoutRow(100, Duration.ofDays(2));
		String k2 = bytesWithoutRow(100, Duration.ofMinutes(1));
		String oldTemp = "ab/cd/upload-abc.tmp";
		String recentTemp = "ab/cd/upload-def.tmp";
		fileAt(oldTemp, 50, Duration.ofDays(2));
		fileAt(recentTemp, 50, Duration.ofMinutes(1));
		String uuid = UUID.randomUUID().toString();
		List<String> outside = List.of("notes.txt", "ab/cd/not-a-uuid", "abc/de/" + uuid, "ab/cd/" + uuid + ".bak");
		for (String key : outside) {
			fileAt(key, 30, Duration.ofDays(30));
		}
		java.nio.file.Path mediaFile = mediaRoot().resolve("ab/cd/" + UUID.randomUUID());
		java.nio.file.Files.createDirectories(mediaFile.getParent());
		java.nio.file.Files.write(mediaFile, new byte[40]);
		java.nio.file.Files.setLastModifiedTime(mediaFile, java.nio.file.attribute.FileTime
				.from(Instant.now(clock).minus(Duration.ofDays(30))));
		try {
			// when a run happens
			cleanup.run();
			boolean afterFirstK1 = bytesExist(k1);
			boolean afterFirstOldTemp = bytesExist(oldTemp);
			boolean afterFirstK2 = bytesExist(k2);
			boolean afterFirstRecentTemp = bytesExist(recentTemp);
			boolean afterFirstKept = bytesExist(kept.storageKey());
			List<Boolean> afterFirstOutside = outside.stream().map(this::bytesExist).toList();
			boolean mediaUntouched = java.nio.file.Files.exists(mediaFile);
			advance(Duration.ofDays(1));
			cleanup.run();

			// then K1 and the old temporary file are deleted
			assertFalse(afterFirstK1);
			assertFalse(afterFirstOldTemp);
			// and K2, the recent temporary file and the bytes of the import with a row remain
			assertTrue(afterFirstK2);
			assertTrue(afterFirstRecentTemp);
			assertTrue(afterFirstKept);
			// and all the files outside the key pattern remain
			assertEquals(List.of(true, true, true, true), afterFirstOutside);
			// and the media bytes are not touched
			assertTrue(mediaUntouched);
			// and after the clock passes the grace and another run K2 is deleted too
			assertFalse(bytesExist(k2));
			assertTrue(bytesExist(kept.storageKey()));
			assertTrue(outside.stream().allMatch(this::bytesExist));
		}
		finally {
			java.nio.file.Files.deleteIfExists(mediaFile);
		}
	}

	@Test
	@DisplayName("[content-import/R3-S8] A key that an import file or an import page references is never swept")
	void referencedKeysAreNeverSwept() {
		// given an old import whose file key and page key are the same key, and an old import page row, written
		// directly, whose key differs from that of its file and whose bytes are stored, all older than the grace
		// and the retention not yet passed; and one old orphan, so that the run is seen to sweep
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow imported = importAged(teacherA, 100, Duration.ofDays(5));
		String pageKey = bytesWithoutRow(100, Duration.ofDays(5));
		jdbc.sql("""
				insert into import_pages (import_id, n, width, height, storage_key, size_bytes)
				values (:id, 2, 10, 10, :key, 100)
				""")
				.param("id", imported.id())
				.param("key", pageKey)
				.update();
		String orphan = bytesWithoutRow(100, Duration.ofDays(5));

		// when a run happens
		Throwable thrown = runCatching();

		// then no exception is thrown
		assertNull(thrown);
		// and the bytes of both keys remain
		assertTrue(bytesExist(imported.storageKey()));
		assertTrue(bytesExist(pageKey));
		// and the run did sweep: the old orphan is gone
		assertFalse(bytesExist(orphan));
	}

	@Test
	@DisplayName("[content-import/R3-S9] The bytes of a teacher removed by a users cascade are swept")
	void bytesOfARemovedTeacherAreSwept() {
		// given a teacher with two stored imports, whose users row is deleted directly so that the rows are gone by
		// the cascade and the bytes remain, and the clock past the grace
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow first = importAged(teacherA, 100, Duration.ofMinutes(5));
		ImportRow second = importAged(teacherA, 100, Duration.ofMinutes(5));
		jdbc.sql("delete from users where id = :id").param("id", teacherA).update();
		boolean rowsGone = importRows().isEmpty() && pageRows().isEmpty();
		boolean bytesRemain = bytesExist(first.storageKey()) && bytesExist(second.storageKey());
		advance(Duration.ofDays(2));

		// when a run happens
		Throwable thrown = runCatching();

		// then the cascade left the bytes and the run deletes both
		assertTrue(rowsGone);
		assertTrue(bytesRemain);
		assertNull(thrown);
		assertFalse(bytesExist(first.storageKey()));
		assertFalse(bytesExist(second.storageKey()));
	}

	@Test
	@DisplayName("[content-import/R3-S10] A failed byte delete does not stop the run, and the run logs counts only")
	void failedByteDeleteDoesNotStopTheRun() {
		// given teacher A with imports X, Y and Z older than the retention, an import storage whose delete of X's key
		// fails with an IOException, and the log output being captured
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow x = importAged(teacherA, 200, Duration.ofDays(15));
		ImportRow y = importAged(teacherA, 300, Duration.ofDays(15));
		ImportRow z = importAged(teacherA, 400, Duration.ofDays(15));
		storage.failDeleteOf(x.storageKey());

		// when a run happens, and the storage is repaired and a second run happens
		Throwable thrown;
		List<String> firstLines;
		String firstText;
		try (LogCapture log = new LogCapture()) {
			thrown = runCatching();
			firstLines = log.infoMessages(CLEANUP_SERVICE);
			firstText = log.text();
		}
		boolean rowsGone = !rowExists(x.id()) && !rowExists(y.id()) && !rowExists(z.id());
		boolean bytesAfterFirst = bytesExist(x.storageKey()) && !bytesExist(y.storageKey())
				&& !bytesExist(z.storageKey());
		storage.reset();
		List<String> secondLines;
		String secondText;
		try (LogCapture log = new LogCapture()) {
			cleanup.run();
			secondLines = log.infoMessages(CLEANUP_SERVICE);
			secondText = log.text();
		}

		// then after the first run the rows of X, Y and Z are gone, only the bytes of X remain, the run did not throw
		assertNull(thrown);
		assertTrue(rowsGone);
		assertTrue(bytesAfterFirst);
		// and exactly one info line states 3 imports, 0 orphan files, 1 failed byte delete and the sizes of Y and Z
		assertEquals(1, firstLines.size());
		assertEquals(List.of(3L, 0L, 1L, 700L), numbersIn(firstLines.get(0)));
		// and after the second run the bytes of X are gone and the line states 0, 1, 0 and the size of X
		assertFalse(bytesExist(x.storageKey()));
		assertEquals(1, secondLines.size());
		assertEquals(List.of(0L, 1L, 0L, 200L), numbersIn(secondLines.get(0)));
		// and the captured log contains no storage key or uuid, no import id and no id of teacher A
		for (String text : List.of(firstText, secondText)) {
			for (ImportRow row : List.of(x, y, z)) {
				assertFalse(text.contains(row.storageKey()), "key in log");
				assertFalse(text.contains(row.storageKey().substring(row.storageKey().lastIndexOf('/') + 1)),
						"uuid in log");
				assertFalse(text.contains(row.id().toString()), "import id in log");
			}
			assertFalse(text.contains(teacherA.toString()), "teacher id in log");
		}
	}

	@Test
	@DisplayName("[content-import/R3-S11] A run that finds another run holding the lock does nothing, and the media run does not block it")
	void aRunThatFindsTheLockHeldDoesNothing() throws Exception {
		// given an import older than the retention (once the clock moves) and another run that holds the import
		// run's advisory lock, blocked inside its listing, and then another session that holds the media lock
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow imported = importAged(teacherA, 100, Duration.ofMinutes(1));
		ExecutorService executor = Executors.newSingleThreadExecutor();
		try {
			storage.holdList();
			Future<?> holder = executor.submit(cleanup::run);
			boolean holderListing = storage.awaitListEntered();
			advance(RETENTION.plusDays(1));

			// when a run happens with the lock held
			List<String> heldLines;
			try (LogCapture log = new LogCapture()) {
				cleanup.run();
				heldLines = log.infoMessages(CLEANUP_SERVICE);
			}
			boolean untouched = rowExists(imported.id()) && bytesExist(imported.storageKey());
			long locksWhileHeld = advisoryLocks();

			// and the holder finishes and a run happens again
			storage.release();
			holder.get(30, TimeUnit.SECONDS);
			storage.reset();
			cleanup.run();
			boolean deletedAfterRelease = !rowExists(imported.id());
			long locksAfter = advisoryLocks();

			// and a run happens while the media lock is held
			ImportRow second = importAged(teacherA, 100, RETENTION.plusDays(1));
			boolean mediaRunDeleted;
			try (Connection media = dataSource.getConnection()) {
				lock(media, MEDIA_LOCK_KEY);
				try {
					cleanup.run();
					mediaRunDeleted = !rowExists(second.id());
				}
				finally {
					unlock(media, MEDIA_LOCK_KEY);
				}
			}

			// and a run that fails with an exception happens, then another
			importAged(teacherA, 100, RETENTION.plusDays(1));
			storage.failList();
			runCatching();
			long locksAfterFailure = advisoryLocks();
			storage.reset();
			ImportRow fourth = importAged(teacherA, 100, RETENTION.plusDays(1));
			cleanup.run();

			// then the first run found the lock held, deleted nothing and logged no line with counts
			assertTrue(holderListing, "the first run never reached its listing");
			assertEquals(1, locksWhileHeld);
			assertTrue(untouched);
			assertEquals(List.of(), heldLines);
			// and the second run deletes the import and releases the lock
			assertTrue(deletedAfterRelease);
			assertEquals(0, locksAfter);
			// and the run while the media lock is held proceeds
			assertTrue(mediaRunDeleted);
			// and after a run that fails the lock is released and the next run proceeds
			assertEquals(0, locksAfterFailure);
			assertFalse(rowExists(fourth.id()));
		}
		finally {
			storage.reset();
			executor.shutdownNow();
		}
	}

	@Test
	@DisplayName("[content-import/R3-S13] With no retention property an import 13 days old stays and one 14 days and 1 minute old is deleted")
	void defaultRetentionIsFourteenDays() {
		// given no retention property and imports 13 days old and 14 days and 1 minute old
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		ImportRow young = importAged(teacherA, 100, Duration.ofDays(13));
		ImportRow old = importAged(teacherA, 100, Duration.ofDays(14).plusMinutes(1));

		// when a run happens
		cleanup.run();

		// then the older import is deleted and the younger stays
		assertFalse(rowExists(old.id()));
		assertFalse(bytesExist(old.storageKey()));
		assertTrue(rowExists(young.id()));
		assertTrue(bytesExist(young.storageKey()));
	}

	private static void lock(Connection connection, long key) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement("select pg_advisory_lock(?)")) {
			statement.setLong(1, key);
			statement.execute();
		}
	}

	private static void unlock(Connection connection, long key) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement("select pg_advisory_unlock(?)")) {
			statement.setLong(1, key);
			statement.execute();
		}
	}
}
