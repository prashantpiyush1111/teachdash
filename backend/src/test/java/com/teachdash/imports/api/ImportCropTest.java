package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import javax.imageio.IIOException;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.imports.support.CropFixtures;
import com.teachdash.imports.support.ImportCropLargeApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.imports.support.JpegSegments;
import com.teachdash.imports.support.RecordingImageReaders;
import com.teachdash.imports.support.StreamGate;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R17-S1 to S4, S7, S8 and S10: what a crop stores, and what it refuses once the page is read. */
class ImportCropTest extends ImportCropLargeApiTest {

	@Test
	@DisplayName("[content-import/R17-S1] A crop becomes a library image and the import does not change")
	void cropBecomesALibraryImage() {
		// given a logged-in teacher A with an import of a 400 by 200 pixel PNG page and a lesson part
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(400, 200), "image/png", 400, 200);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Pictures", 1);
		UUID part = createPart(teacherA, lesson, "Part", 1);
		List<ImportRow> importsBefore = importRows();
		List<PageRow> pagesBefore = pageRows();
		List<String> keysBefore = storedKeys();
		byte[] pageBefore = storedBytes(imported.storageKey());

		// when teacher A crops the top left quarter, reads the returned id and creates an image item with it
		Response cropped = crop(teacher, imported.id(), rect("0", "0", "0.5", "0.5"));
		String id = cropped.statusCode() == 201 ? cropped.jsonPath().getString("id") : UUID.randomUUID().toString();
		Response read = teacher.get("/api/media/" + id);
		Response item = teacher.post(
				"/api/teacher/courses/" + course + "/lessons/" + lesson + "/parts/" + part + "/items",
				Map.of("type", "image", "payload", Map.of("mediaId", id)));

		// then the crop answer is 201 with exactly id, kind "image", contentType "image/jpeg" and sizeBytes
		assertEquals(201, cropped.statusCode(), cropped.asString());
		assertEquals(Set.of("id", "kind", "contentType", "sizeBytes"), cropped.jsonPath().getMap("$").keySet());
		assertEquals("image", cropped.jsonPath().getString("kind"));
		assertEquals("image/jpeg", cropped.jsonPath().getString("contentType"));
		// and the read is 200 with a 200 by 100 pixel JPEG of that many bytes
		assertEquals(200, read.statusCode());
		assertEquals("image/jpeg", read.contentType());
		byte[] bytes = read.asByteArray();
		assertTrue(CropFixtures.isJpeg(bytes));
		assertEquals(cropped.jsonPath().getLong("sizeBytes"), bytes.length);
		BufferedImage image = CropFixtures.decode(bytes);
		assertEquals("200x100", image.getWidth() + "x" + image.getHeight());
		// and the item create is 201
		assertEquals(201, item.statusCode(), item.asString());
		// and there is exactly one media_files row of teacher A
		assertEquals(1, mediaRows().size());
		assertEquals(teacherA, mediaRows().get(0).teacherId());
		assertEquals(id, mediaRows().get(0).id().toString());
		// and the import's rows and stored bytes are unchanged
		assertEquals(importsBefore, importRows());
		assertEquals(pagesBefore, pageRows());
		assertEquals(keysBefore, storedKeys());
		assertEquals(List.of(), tempFiles());
		assertArrayEquals(pageBefore, storedBytes(imported.storageKey()));
	}

	@Test
	@DisplayName("[content-import/R17-S2] The crop holds the pixels of the rectangle at their size")
	void cropHoldsThePixelsOfTheRectangle() {
		// given a 400 by 200 blue PNG page with a red area x 100-199, y 50-149 and a green area x 200-299, y 50-149
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		BufferedImage page = CropFixtures.solid(400, 200, Color.BLUE);
		CropFixtures.fill(page, Color.RED, 100, 50, 100, 100);
		CropFixtures.fill(page, Color.GREEN, 200, 50, 100, 100);
		ImportRow imported = createImport(teacherA, CropFixtures.pngOf(page), "image/png", 400, 200);

		// when teacher A crops {x 0.25, y 0.25, width 0.5, height 0.5}
		Response response = crop(teacher, imported.id(), rect("0.25", "0.25", "0.5", "0.5"));

		// then the stored JPEG is 200 by 100 pixels, red on the left and green on the right, within 25 per channel
		BufferedImage result = CropFixtures.decode(cropped(response));
		assertEquals("200x100", result.getWidth() + "x" + result.getHeight());
		assertColour(Color.RED, result, 0, 0);
		assertColour(Color.RED, result, 10, 50);
		assertColour(Color.GREEN, result, 190, 50);
		assertColour(Color.GREEN, result, 199, 99);
	}

	@Test
	@DisplayName("[content-import/R17-S3] A rectangle that reaches the page edge is accepted despite rounding in the numbers")
	void rectangleReachingTheEdgeIsAccepted() {
		// given a logged-in teacher A with a 200 by 100 pixel page
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(200, 100), "image/png", 200, 100);

		// when teacher A crops the four rectangles
		Response rounded = crop(teacher, imported.id(), rect("0.7", "0", "0.30000000000000004", "1"));
		Response whole = crop(teacher, imported.id(), rect("0", "0", "1", "1"));
		Response withinTolerance = crop(teacher, imported.id(), rect("0.5", "0", "0.5000000005", "1"));
		Response over = crop(teacher, imported.id(), rect("0.5", "0", "0.500000002", "1"));

		// then the first three are 201 with JPEGs of 60 by 100, 200 by 100 and 100 by 100 pixels
		assertCroppedSize(60, 100, rounded);
		assertCroppedSize(200, 100, whole);
		assertCroppedSize(100, 100, withinTolerance);
		// and the fourth is refused for its width and stores nothing
		assertInvalid(over, "rect.width", "INVALID_FORMAT");
		assertEquals(3, mediaRows().size());
		assertEquals(3, mediaFiles().size());
	}

	@Test
	@DisplayName("[content-import/R17-S4] A crop needs at least 32 pixels on each side after rounding")
	void cropNeeds32PixelsOnEachSide() {
		// given a logged-in teacher A with a 200 by 200 pixel page
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(200, 200), "image/png", 200, 200);
		UUID id = imported.id();

		// when teacher A crops the five pairs at x 0, y 0, and then the two rectangles with edges 2 and 34
		Response exact = crop(teacher, id, rect("0", "0", "0.16", "0.16"));
		Response roundedUp = crop(teacher, id, rect("0", "0", "0.159", "0.159"));
		List<MediaRow> rowsBeforeRefusals = mediaRows();
		List<String> filesBeforeRefusals = mediaFiles();
		Response narrow = crop(teacher, id, rect("0", "0", "0.155", "0.5"));
		Response low = crop(teacher, id, rect("0", "0", "0.5", "0.155"));
		Response both = crop(teacher, id, rect("0", "0", "0.155", "0.155"));
		List<MediaRow> rowsAfterRefusals = mediaRows();
		List<String> filesAfterRefusals = mediaFiles();
		Response edgesOfX = crop(teacher, id, rect("0.012", "0", "0.156", "0.16"));
		Response edgesOfY = crop(teacher, id, rect("0", "0.012", "0.16", "0.156"));

		// then the first two are 201 with 32 by 32 pixel JPEGs
		assertCroppedSize(32, 32, exact);
		assertCroppedSize(32, 32, roundedUp);
		// and the next three are refused, each naming its short sides, and nothing is stored for them
		assertInvalid(narrow, "rect.width", "INVALID_FORMAT");
		assertInvalid(low, "rect.height", "INVALID_FORMAT");
		assertInvalid(both, "rect.height", "INVALID_FORMAT", "rect.width", "INVALID_FORMAT");
		assertEquals(rowsBeforeRefusals, rowsAfterRefusals);
		assertEquals(filesBeforeRefusals, filesAfterRefusals);
		// and the last two are 201 with 32 by 32 pixel JPEGs: both edges are rounded, not the side
		assertCroppedSize(32, 32, edgesOfX);
		assertCroppedSize(32, 32, edgesOfY);
		assertEquals(4, mediaRows().size());
		assertEquals(4, mediaFiles().size());
	}

	@Test
	@DisplayName("[content-import/R17-S7] A page that cannot be decoded is refused, a JPEG that lacks only its end marker is not")
	void undecodablePageIsRefused() {
		// given stored imports of a cut PNG and JPEG (their headers read, their pixel data stops halfway), of the 3
		// bytes FF D8 FF, of JPEGs with three extra bytes before the scan marker (whole and cut) and of a JPEG
		// without its end marker
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] jpeg = CropFixtures.jpegOf(CropFixtures.noise(200, 120));
		ImportRow cutPng = page(teacherA, CropFixtures.cutPng(CropFixtures.pngOf(CropFixtures.noise(200, 120))),
				"image/png");
		ImportRow cutJpeg = page(teacherA, CropFixtures.cutJpeg(jpeg), "image/jpeg");
		ImportRow threeBytes = page(teacherA, new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF }, "image/jpeg");
		ImportRow cutExtra = page(teacherA,
				CropFixtures.jpegWithExtraBytesBeforeScan(CropFixtures.cutJpeg(jpeg)), "image/jpeg");
		ImportRow extra = page(teacherA, CropFixtures.jpegWithExtraBytesBeforeScan(jpeg), "image/jpeg");
		ImportRow noEndMarker = page(teacherA, CropFixtures.jpegWithoutEndMarker(jpeg), "image/jpeg");
		String whole = rect("0", "0", "1", "1");
		String small = rect("0", "0", "0.1", "1");

		// when teacher A crops the whole of the four damaged pages, then a rectangle 20 pixels wide of the cut JPEG
		// and of the 3-byte page, and then the whole of the two pages that lose nothing
		Response ofCutPng = crop(teacher, cutPng.id(), whole);
		Response ofCutJpeg = crop(teacher, cutJpeg.id(), whole);
		Response ofThreeBytes = crop(teacher, threeBytes.id(), whole);
		Response ofCutExtra = crop(teacher, cutExtra.id(), whole);
		Response smallOfCutJpeg = crop(teacher, cutJpeg.id(), small);
		Response smallOfThreeBytes = crop(teacher, threeBytes.id(), small);
		Response ofNoEndMarker = crop(teacher, noEndMarker.id(), whole);
		Response ofExtra = crop(teacher, extra.id(), whole);

		// then the first four are 422 PAGE_UNREADABLE with no errors
		assertProblemWithoutErrors(ofCutPng, 422, "PAGE_UNREADABLE");
		assertProblemWithoutErrors(ofCutJpeg, 422, "PAGE_UNREADABLE");
		assertProblemWithoutErrors(ofThreeBytes, 422, "PAGE_UNREADABLE");
		assertProblemWithoutErrors(ofCutExtra, 422, "PAGE_UNREADABLE");
		// and the small rectangle is 400 for the cut JPEG and 422 for the 3-byte page
		assertInvalid(smallOfCutJpeg, "rect.width", "INVALID_FORMAT");
		assertProblemWithoutErrors(smallOfThreeBytes, 422, "PAGE_UNREADABLE");
		// and the last two are 201 with JPEGs of the page size, whose files are the only rows and stored files
		assertCroppedSize(200, 120, ofNoEndMarker);
		assertCroppedSize(200, 120, ofExtra);
		assertEquals(
				Set.of(ofNoEndMarker.jsonPath().getString("id"), ofExtra.jsonPath().getString("id")),
				Set.copyOf(mediaRows().stream().map(row -> row.id().toString()).toList()));
		assertEquals(2, mediaRows().size());
		assertEquals(mediaRows().stream().map(MediaRow::storageKey).sorted().toList(), mediaFiles());
	}

	@Test
	@DisplayName("[content-import/R17-S7] A JPEG whose data ends early is refused although it has its end marker")
	void jpegWithShortDataAndEndMarkerIsRefused() {
		// given a stored JPEG whose pixel data stops halfway and then has the end marker
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] jpeg = CropFixtures.jpegOf(CropFixtures.noise(200, 120));
		ImportRow shortData = page(teacherA, CropFixtures.cutJpegWithEndMarker(jpeg), "image/jpeg");

		// when teacher A crops the whole page
		Response response = crop(teacher, shortData.id(), rect("0", "0", "1", "1"));

		// then it is 422 PAGE_UNREADABLE with no errors and nothing is stored
		assertProblemWithoutErrors(response, 422, "PAGE_UNREADABLE");
		assertNothingStored();
	}

	@Test
	@DisplayName("[content-import/R17-S7] A colour profile warning does not turn a missing end marker into a refusal")
	void invalidColourProfileWithoutEndMarkerIsNotRefused() {
		// given a stored JPEG with an invalid ICC profile and without its end marker; the reader warns of the profile
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] jpeg = CropFixtures.jpegOf(CropFixtures.noise(200, 120));
		byte[] content = CropFixtures.jpegWithoutEndMarker(JpegSegments.withInvalidIcc(jpeg));
		List<String> warnings = readWarnings(content);
		assertTrue(warnings.stream().anyMatch(warning -> warning.contains("Embedded color profile")),
				warnings::toString);
		assertTrue(warnings.stream().anyMatch(warning -> warning.contains("Missing EOI marker")),
				warnings::toString);
		ImportRow imported = page(teacherA, content, "image/jpeg");

		// when teacher A crops the whole page
		Response response = crop(teacher, imported.id(), rect("0", "0", "1", "1"));

		// then it is 201 with a JPEG of the page size
		assertCroppedSize(200, 120, response);
	}

	@Test
	@DisplayName("[content-import/R17-S10] A page stream that fails to close leaves no storage key in the log")
	void failedCloseLeavesNoStorageKeyInTheLog() {
		// given a logged-in teacher A with a page whose stream fails on close with a message that holds its key, and
		// the log output being captured
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(100, 80), "image/png", 100, 80);
		String key = imported.storageKey();
		storage.failCloseOf(key);
		String whole = rect("0", "0", "1", "1");
		Response closeFails;
		Response decodeAndCloseFail;
		String afterClose;
		String afterBoth;
		try (LogCapture log = new LogCapture()) {
			// when teacher A crops the page, and then again while the decode fails for lack of memory
			closeFails = crop(teacher, imported.id(), whole);
			afterClose = log.text();
			try (RecordingImageReaders readers = RecordingImageReaders.install()) {
				readers.failNextDecode(new IIOException("decode failed", new OutOfMemoryError("test")));
				decodeAndCloseFail = crop(teacher, imported.id(), whole);
			}
			afterBoth = log.text().substring(afterClose.length());
		}

		// then both are 500 and logged, neither log holds the key, and nothing is stored
		assertEquals(500, closeFails.statusCode(), closeFails.asString());
		assertEquals(500, decodeAndCloseFail.statusCode(), decodeAndCloseFail.asString());
		assertTrue(afterClose.contains("IOException"), afterClose);
		assertTrue(afterBoth.contains("OutOfMemoryError"), afterBoth);
		for (String logged : List.of(afterClose, afterBoth)) {
			assertFalse(logged.contains(key), logged);
			assertFalse(logged.contains(key.substring(key.lastIndexOf('/') + 1)), logged);
		}
		assertNothingStored();
	}

	@Test
	@DisplayName("[content-import/R17-S8] An import deleted while its crop is running still gives the image")
	void importDeletedDuringTheCropStillGivesTheImage() throws Exception {
		// given a logged-in teacher A with an import, and a page stream that blocks on its first read until released
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient cropping = loggedInAs("a@example.com");
		TestClient deleting = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(100, 80), "image/png", 100, 80);
		StreamGate gate = storage.hold(imported.storageKey());
		ExecutorService executor = Executors.newSingleThreadExecutor();
		boolean blocked;
		Response deleted;
		Response response;
		try {
			// when teacher A posts a crop, deletes the import while the crop is blocked, and the stream is released
			Future<Response> running = executor.submit(() -> crop(cropping, imported.id(), rect("0", "0", "1", "1")));
			blocked = gate.awaitReaderOf(running);
			deleted = deleting.delete(IMPORTS + "/" + imported.id());
			gate.release();
			response = running.get(30, TimeUnit.SECONDS);
		}
		finally {
			gate.release();
			executor.shutdownNow();
		}

		// then the delete is 204, the crop is 201 with a JPEG in the teacher's library, and the import is gone
		assertCroppedSize(100, 80, response);
		assertTrue(blocked, "the crop was never blocked on the page stream");
		assertEquals(204, deleted.statusCode(), deleted.asString());
		assertEquals(1, mediaRows().size());
		assertEquals(teacherA, mediaRows().get(0).teacherId());
		assertEquals(List.of(), importRows());
		assertEquals(List.of(), pageRows());
		assertEquals(404, deleting.get(IMPORTS + "/" + imported.id()).statusCode());
	}

	@Test
	@DisplayName("[content-import/R17-S10] The log of a crop holds no rectangle and no bytes")
	void logOfACropHoldsNoRectangleAndNoBytes() {
		// given a logged-in teacher A with a readable page and a cut-off page, and the log output being captured
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] png = CropFixtures.pngOf(CropFixtures.noise(400, 400));
		byte[] cut = CropFixtures.cutPng(png);
		ImportRow readable = createImport(teacherA, png, "image/png", 400, 400);
		ImportRow damaged = createImport(teacherA, cut, "image/png", 400, 400);
		String body = rect("0.1234567", "0.2345671", "0.3456712", "0.4567123");
		try (LogCapture log = new LogCapture()) {
			// when teacher A crops the rectangle of each
			Response stored = crop(teacher, readable.id(), body);
			Response refused = crop(teacher, damaged.id(), body);

			// then one line names the import id and the new media id
			byte[] result = cropped(stored);
			assertProblemWithoutErrors(refused, 422, "PAGE_UNREADABLE");
			String text = log.text();
			String mediaId = stored.jsonPath().getString("id");
			assertEquals(1, text.lines()
					.filter(line -> line.contains(readable.id().toString()) && line.contains(mediaId))
					.count(), text);
			// and one names the import id of the cut-off page and PAGE_UNREADABLE
			assertEquals(1, text.lines()
					.filter(line -> line.contains(damaged.id().toString()) && line.contains("PAGE_UNREADABLE"))
					.count(), text);
			// and no line holds one of the four numbers
			for (String number : List.of("0.1234567", "0.2345671", "0.3456712", "0.4567123")) {
				assertFalse(text.contains(number), number);
			}
			// and no width or height key, and no size: the page is 400x400 and the crop 139x183
			assertFalse(Pattern.compile("(?i)\\b(width|height)\\b\"?\\s*[=:]").matcher(text).find(), text);
			assertFalse(Pattern.compile("(?<![0-9a-zA-Z])[1-9]\\d{1,4}\\s?x\\s?\\d{2,5}(?![0-9a-zA-Z])")
					.matcher(text).find(), text);
			// and no storage key
			for (String key : List.of(readable.storageKey(), damaged.storageKey(), mediaRows().get(0).storageKey())) {
				assertFalse(text.contains(key));
				assertFalse(text.contains(key.substring(key.lastIndexOf('/') + 1)));
			}
			// and no bytes of a page or of the crop in hexadecimal or base64
			for (byte[] bytes : List.of(png, cut, result)) {
				assertFalse(text.toLowerCase().contains(HexFormat.of().formatHex(Arrays.copyOf(bytes, 16))));
				assertFalse(text.contains(Base64.getEncoder().encodeToString(Arrays.copyOf(bytes, 15))));
			}
		}
	}

	/** A stored page of the 200 by 120 noise image or of a damaged copy of it. */
	private ImportRow page(UUID teacherId, byte[] content, String contentType) {
		return createImport(teacherId, content, contentType, 200, 120);
	}

	/** The warnings the JDK reader gives while it reads the whole image. */
	private static List<String> readWarnings(byte[] content) {
		try (ImageInputStream stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(content))) {
			ImageReader reader = ImageIO.getImageReaders(stream).next();
			try {
				List<String> warnings = new ArrayList<>();
				reader.addIIOReadWarningListener((source, warning) -> warnings.add(warning));
				reader.setInput(stream, true, true);
				reader.read(0);
				return warnings;
			}
			finally {
				reader.dispose();
			}
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static void assertColour(Color expected, BufferedImage image, int x, int y) {
		Color actual = new Color(image.getRGB(x, y));
		String at = "pixel (" + x + ", " + y + ") is " + actual;
		assertEquals(expected.getRed(), actual.getRed(), 25, at);
		assertEquals(expected.getGreen(), actual.getGreen(), 25, at);
		assertEquals(expected.getBlue(), actual.getBlue(), 25, at);
	}
}
