package com.teachdash.imports.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Value;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * Base of the import tests: a temp import root of its own, the test-profile limits (application-test.properties:
 * image 1000, multipart 2500, quota 5000 bytes, 3 imports, 10000 pixels) and direct creation of stored imports,
 * because the import endpoints are not available to setup.
 */
public abstract class ImportApiTest extends ApiTest {

	protected static final String IMPORTS = "/api/teacher/imports";

	private static final Pattern STORED_KEY = Pattern
			.compile("[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

	@Value("${teachdash.import.dir}")
	private String importDir;

	@BeforeEach
	void emptyImportRoot() throws IOException {
		Path root = Files.createDirectories(importRoot());
		try (Stream<Path> paths = Files.walk(root)) {
			for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
				if (!path.equals(root)) {
					Files.delete(path);
				}
			}
		}
	}

	protected Path importRoot() {
		return Path.of(importDir);
	}

	protected TestClient loggedInTeacher(String email) {
		createTeacher(email, "teacher-pass-1");
		return loggedInAs(email);
	}

	protected static Response upload(TestClient client, String fileName, String partType, byte[] content) {
		return client.postMultipart(IMPORTS, "file", fileName, partType, content);
	}

	/** The keys of the stored files (ab/cd/uuid), sorted. */
	protected List<String> storedKeys() {
		return regularFiles().filter(key -> STORED_KEY.matcher(key).matches()).toList();
	}

	/** Every other file under the root: the temp files of writes in progress or left behind, sorted. */
	protected List<String> tempFiles() {
		return regularFiles().filter(key -> !STORED_KEY.matcher(key).matches()).toList();
	}

	protected byte[] storedBytes(String key) {
		try {
			return Files.readAllBytes(importRoot().resolve(key));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** An import_files row as stored, read by direct SQL. */
	public record ImportRow(
			UUID id,
			UUID teacherId,
			String contentType,
			long sizeBytes,
			String sha256,
			String storageKey,
			String status,
			Instant createdAt) {
	}

	/** An import_pages row as stored, read by direct SQL. */
	public record PageRow(
			UUID importId,
			int n,
			int width,
			int height,
			String storageKey,
			long sizeBytes) {
	}

	protected List<ImportRow> importRows() {
		return jdbc.sql("""
				select id, teacher_id, content_type, size_bytes, sha256, storage_key, status, created_at
				from import_files order by created_at, id
				""")
				.query((rs, i) -> new ImportRow(
						rs.getObject("id", UUID.class),
						rs.getObject("teacher_id", UUID.class),
						rs.getString("content_type"),
						rs.getLong("size_bytes"),
						rs.getString("sha256"),
						rs.getString("storage_key"),
						rs.getString("status"),
						rs.getTimestamp("created_at").toInstant()))
				.list();
	}

	protected List<PageRow> pageRows() {
		return jdbc.sql("""
				select import_id, n, width, height, storage_key, size_bytes from import_pages order by import_id, n
				""")
				.query((rs, i) -> new PageRow(
						rs.getObject("import_id", UUID.class),
						rs.getInt("n"),
						rs.getInt("width"),
						rs.getInt("height"),
						rs.getString("storage_key"),
						rs.getLong("size_bytes")))
				.list();
	}

	/** The sum of size_bytes of the teacher's imports. */
	protected long usedBytes(UUID teacherId) {
		return jdbc.sql("select coalesce(sum(size_bytes), 0) from import_files where teacher_id = :teacher")
				.param("teacher", teacherId)
				.query(Long.class)
				.single();
	}

	/**
	 * Creates an import of one page for the teacher: the bytes are written under a new key in the storage layout and
	 * the import_files and import_pages rows are inserted, both directly.
	 */
	protected ImportRow createImport(UUID teacherId, byte[] content, String contentType, int width, int height) {
		return createImport(teacherId, content, contentType, width, height, Instant.now(clock));
	}

	protected ImportRow createImport(
			UUID teacherId,
			byte[] content,
			String contentType,
			int width,
			int height,
			Instant createdAt) {
		UUID id = UUID.randomUUID();
		UUID name = UUID.randomUUID();
		String hex = name.toString().replace("-", "");
		String key = hex.substring(0, 2) + "/" + hex.substring(2, 4) + "/" + name;
		Path target = importRoot().resolve(key);
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, content);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		String sha256 = sha256Hex(content);
		jdbc.sql("""
				insert into import_files (id, teacher_id, content_type, size_bytes, sha256, storage_key, status, created_at)
				values (:id, :teacher, :contentType, :size, :sha256, :key, 'ready', :createdAt)
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.param("contentType", contentType)
				.param("size", (long) content.length)
				.param("sha256", sha256)
				.param("key", key)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
		jdbc.sql("""
				insert into import_pages (import_id, n, width, height, storage_key, size_bytes)
				values (:id, 1, :width, :height, :key, :size)
				""")
				.param("id", id)
				.param("width", width)
				.param("height", height)
				.param("key", key)
				.param("size", (long) content.length)
				.update();
		return new ImportRow(id, teacherId, contentType, content.length, sha256, key, "ready", createdAt);
	}

	public static String sha256Hex(byte[] content) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	private Stream<String> regularFiles() {
		try (Stream<Path> paths = Files.walk(importRoot())) {
			return paths.filter(Files::isRegularFile)
					.map(path -> importRoot().relativize(path).toString())
					.sorted()
					.toList()
					.stream();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
