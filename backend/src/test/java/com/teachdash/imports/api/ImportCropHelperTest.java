package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.Color;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import javax.imageio.IIOException;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.InputStreamSource;

import com.teachdash.common.ApiException;
import com.teachdash.imports.domain.CropRect;
import com.teachdash.imports.domain.PageCropper;
import com.teachdash.imports.support.Attempt;
import com.teachdash.imports.support.CropFixtures;
import com.teachdash.imports.support.ImportCropLargeApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.imports.support.JpegSegments;
import com.teachdash.imports.support.PngPages;
import com.teachdash.imports.support.RecordingImageReaders;
import com.teachdash.imports.support.RecordingImageReaders.Decode;
import com.teachdash.imports.support.StreamGate;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** content-import R18-S1 to S4 and S6: the crop helper, with its default properties. */
class ImportCropHelperTest extends ImportCropLargeApiTest {

	private static final CropRect WHOLE = new CropRect(0, 0, 1, 1);

	@Autowired
	private PageCropper cropper;

	@Test
	@DisplayName("[content-import/R18-S1] The long side is capped and a small crop is not enlarged")
	void longSideIsCappedAndASmallCropIsNotEnlarged() {
		// given the default cap of 2000 and a logged-in teacher A with a page 400 pixels wide and 2400 high
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		ImportRow imported = createImport(teacherA, ImportFixtures.png(400, 2400), "image/png", 400, 2400);

		// when teacher A crops the whole page, and then the rectangle 100 by 60 pixels at its top left
		Response whole = crop(teacher, imported.id(), rect("0", "0", "1", "1"));
		Response small = crop(teacher, imported.id(), rect("0", "0", "0.25", "0.025"));

		// then the first JPEG is 333 by 2000 pixels and the second 100 by 60
		assertCroppedSize(333, 2000, whole);
		assertCroppedSize(100, 60, small);
	}

	@Test
	@DisplayName("[content-import/R18-S2] Only the rectangle is decoded, subsampled when more than twice the cap")
	void onlyTheRectangleIsDecoded() {
		// given the default cap, a recording image reader, and pages of 1000 by 1000, 100 by 4000 and 300 by 9000
		byte[] square = ImportFixtures.png(1000, 1000);
		byte[] tall = ImportFixtures.png(100, 4000);
		byte[] taller = ImportFixtures.png(300, 9000);
		Attempt<byte[]> ofSquare;
		Attempt<byte[]> ofTall;
		Attempt<byte[]> ofTaller;
		List<Decode> decodes;
		try (RecordingImageReaders readers = RecordingImageReaders.install()) {
			// when the helper crops a rectangle of the first and the whole of the other two
			ofSquare = cropped(square, new CropRect(0.25, 0.5, 0.25, 0.25));
			ofTall = cropped(tall, WHOLE);
			ofTaller = cropped(taller, WHOLE);
			decodes = readers.decodes();
		}

		// then the decodes are of the rectangle only, subsampled by 4 for the side over twice the cap
		assertSize(250, 250, ofSquare.returned());
		assertSize(50, 2000, ofTall.returned());
		assertSize(67, 2000, ofTaller.returned());
		assertEquals(
				List.of(
						new Decode(new Rectangle(250, 500, 250, 250), 1, 1, 250, 250),
						new Decode(new Rectangle(0, 0, 100, 4000), 1, 1, 100, 4000),
						new Decode(new Rectangle(0, 0, 300, 9000), 4, 4, 75, 2250)),
				decodes);
		// and no media_files row or stored media file exists
		assertNothingStored();
	}

	@Test
	@DisplayName("[content-import/R18-S3] The result is opaque RGB with the right colours")
	void resultIsOpaqueRgbWithTheRightColours() {
		// given PNG pages of 64 by 64 pixels; where a page has two halves, the left one is opaque
		byte[] rgba = PngPages.png(64, 64, PngPages.RGBA, 8, (x, y) -> new int[] { 255, 0, 0, 0 });
		byte[] paletteWithHole = PngPages.indexed(64, 64,
				new byte[] { 0, (byte) 255, 0, 0, 0, (byte) 255 },
				new byte[] { (byte) 255, 0 },
				(x, y) -> new int[] { x < 32 ? 0 : 1 });
		byte[] redPalette = PngPages.indexed(64, 64, new byte[] { (byte) 255, 0, 0 }, null,
				(x, y) -> new int[] { 0 });
		byte[] grey8 = PngPages.png(64, 64, PngPages.GREY_ALPHA, 8,
				(x, y) -> new int[] { 128, x < 32 ? 255 : 0 });
		byte[] grey16 = PngPages.png(64, 64, PngPages.GREY_ALPHA, 16,
				(x, y) -> new int[] { 32896, x < 32 ? 65535 : 0 });
		byte[] rgb16 = PngPages.png(64, 64, PngPages.RGB, 16,
				(x, y) -> new int[] { 50 * 257, 150 * 257, 200 * 257 });
		assertGreyWithAlpha(128, grey8);
		assertGreyWithAlpha(32896, grey16);

		// when the helper crops each whole page
		Attempt<byte[]> ofRgba = cropped(rgba, WHOLE);
		Attempt<byte[]> ofPaletteWithHole = cropped(paletteWithHole, WHOLE);
		Attempt<byte[]> ofRedPalette = cropped(redPalette, WHOLE);
		Attempt<byte[]> ofGrey8 = cropped(grey8, WHOLE);
		Attempt<byte[]> ofGrey16 = cropped(grey16, WHOLE);
		Attempt<byte[]> ofRgb16 = cropped(rgb16, WHOLE);

		// then each result is a 3-component JPEG with the transparent pixels white and the colours kept
		Color grey = new Color(128, 128, 128);
		assertHalves(Color.WHITE, Color.WHITE, ofRgba.returned());
		assertHalves(Color.GREEN, Color.WHITE, ofPaletteWithHole.returned());
		assertHalves(Color.RED, Color.RED, ofRedPalette.returned());
		assertHalves(grey, Color.WHITE, ofGrey8.returned());
		assertHalves(grey, Color.WHITE, ofGrey16.returned());
		assertHalves(new Color(50, 150, 200), new Color(50, 150, 200), ofRgb16.returned());
	}

	@Test
	@DisplayName("[content-import/R18-S4] EXIF orientation is ignored and no metadata is carried over")
	void exifOrientationIsIgnoredAndNoMetadataIsCarriedOver() {
		// given a JPEG page of 200 by 100 pixels, left half red and right half blue, with an EXIF segment of
		// orientation 6 and an ICC profile segment
		BufferedImage image = CropFixtures.solid(200, 100, Color.RED);
		CropFixtures.fill(image, Color.BLUE, 100, 0, 100, 100);
		byte[] page = JpegSegments.withExifAndIcc(CropFixtures.jpegOf(image), 6);
		assertTrue(JpegSegments.markers(page).containsAll(List.of(JpegSegments.APP1, JpegSegments.APP2)));

		// when the helper crops the whole page
		Attempt<byte[]> result = cropped(page, WHOLE);

		// then the result is 200 by 100 pixels with red on the left and blue on the right
		byte[] jpeg = result.returned();
		assertSize(200, 100, jpeg);
		BufferedImage decoded = CropFixtures.decode(jpeg);
		assertColour(Color.RED, decoded, 50, 50, 25);
		assertColour(Color.BLUE, decoded, 150, 50, 25);
		// and it has no EXIF and no ICC segment
		List<Integer> markers = JpegSegments.markers(jpeg);
		assertFalse(markers.contains(JpegSegments.APP1), markers.toString());
		assertFalse(markers.contains(JpegSegments.APP2), markers.toString());
	}

	@Test
	@DisplayName("[content-import/R18-S6] At most two crops decode at once, and the others wait")
	void atMostTwoCropsDecodeAtOnce() throws Exception {
		// given three helper calls whose page streams block on the first read until released
		byte[] page = ImportFixtures.png(100, 80);
		byte[] cut = CropFixtures.cutPng(CropFixtures.pngOf(CropFixtures.noise(100, 80)));
		StreamGate first = new StreamGate();
		StreamGate second = new StreamGate();
		ExecutorService executor = Executors.newCachedThreadPool(Thread.ofPlatform().daemon().factory());
		boolean oneReading;
		boolean twoReading;
		boolean threeReading;
		List<Attempt<byte[]>> together;
		Attempt<byte[]> unreadable;
		Attempt<byte[]> outOfMemory;
		Attempt<byte[]> tooSmall;
		int failedDecodes;
		boolean oneReadingAfterwards;
		boolean twoReadingAfterwards;
		List<Attempt<byte[]>> afterwards;
		OutOfMemoryError noMemory = new OutOfMemoryError("test");
		try {
			// when they run in parallel and are then released
			List<CompletableFuture<Attempt<byte[]>>> calls = start(executor, 3, held(first, page));
			CompletableFuture<Void> all = CompletableFuture.allOf(calls.toArray(CompletableFuture[]::new));
			oneReading = first.awaitReaderOf(all);
			twoReading = first.awaitReaderOf(all);
			threeReading = first.anotherReaderWithin(500);
			first.release();
			together = results(calls);

			// and later one call fails as unreadable, one for lack of memory and one for the 32 px minimum
			unreadable = bounded(executor, source(cut), WHOLE);
			try (RecordingImageReaders readers = RecordingImageReaders.install()) {
				readers.failNextDecode(new IIOException("decode failed", noMemory));
				outOfMemory = bounded(executor, source(page), WHOLE);
				failedDecodes = readers.decodeCalls();
			}
			tooSmall = bounded(executor, source(page), new CropRect(0, 0, 0.1, 1));

			// and two more calls with blocking streams run in parallel
			List<CompletableFuture<Attempt<byte[]>>> more = start(executor, 2, held(second, page));
			CompletableFuture<Void> both = CompletableFuture.allOf(more.toArray(CompletableFuture[]::new));
			oneReadingAfterwards = second.awaitReaderOf(both);
			twoReadingAfterwards = second.awaitReaderOf(both);
			second.release();
			afterwards = results(more);
		}
		finally {
			first.release();
			second.release();
			executor.shutdownNow();
		}

		// then while blocked only two streams are being read
		together.forEach(call -> assertSize(100, 80, call.returned()));
		assertTrue(oneReading && twoReading, "two calls never read their pages at once");
		assertFalse(threeReading, "a third call read its page while two were decoding");
		// and after the release all three return a JPEG with no error (asserted above)
		assertEquals(3, together.size());
		// and the three failures are of their kinds, the out-of-memory one not reported as an unreadable page
		unreadable.refusedWith("PAGE_UNREADABLE");
		assertNotNull(outOfMemory.error(), "the call without memory returned");
		assertEquals(1, failedDecodes);
		assertTrue(causes(outOfMemory.error()).contains(noMemory), () -> "got " + outOfMemory.error());
		assertFalse(outOfMemory.error() instanceof ApiException refusal && refusal.code().equals("PAGE_UNREADABLE"));
		tooSmall.refusedWith("VALIDATION_FAILED");
		// and after the failures both new streams are being read at once, and both calls return a JPEG
		assertTrue(oneReadingAfterwards && twoReadingAfterwards, "a failed call did not give its place back");
		assertEquals(2, afterwards.size());
		afterwards.forEach(call -> assertSize(100, 80, call.returned()));
	}

	private Attempt<byte[]> cropped(byte[] page, CropRect rect) {
		return Attempt.of(() -> cropper.crop(source(page), rect));
	}

	private static InputStreamSource source(byte[] page) {
		return () -> new ByteArrayInputStream(page);
	}

	private static InputStreamSource held(StreamGate gate, byte[] page) {
		return () -> gate.wrap(new ByteArrayInputStream(page));
	}

	private List<CompletableFuture<Attempt<byte[]>>> start(ExecutorService executor, int count,
			InputStreamSource page) {
		List<CompletableFuture<Attempt<byte[]>>> calls = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			calls.add(CompletableFuture.supplyAsync(() -> Attempt.of(() -> cropper.crop(page, WHOLE)), executor));
		}
		return calls;
	}

	private static List<Attempt<byte[]>> results(List<CompletableFuture<Attempt<byte[]>>> calls) throws Exception {
		List<Attempt<byte[]>> results = new ArrayList<>();
		for (CompletableFuture<Attempt<byte[]>> call : calls) {
			results.add(call.get(30, TimeUnit.SECONDS));
		}
		return results;
	}

	/** One call that must end by itself; a call that waits for a place never given back fails here. */
	private Attempt<byte[]> bounded(ExecutorService executor, InputStreamSource page, CropRect rect) throws Exception {
		return CompletableFuture.supplyAsync(() -> Attempt.of(() -> cropper.crop(page, rect)), executor)
				.get(15, TimeUnit.SECONDS);
	}

	private static List<Throwable> causes(Throwable error) {
		List<Throwable> chain = new ArrayList<>();
		for (Throwable cause = error; cause != null && !chain.contains(cause); cause = cause.getCause()) {
			chain.add(cause);
		}
		return chain;
	}

	private static void assertSize(int width, int height, byte[] jpeg) {
		assertTrue(CropFixtures.isJpeg(jpeg), "not a JPEG");
		BufferedImage image = CropFixtures.decode(jpeg);
		assertEquals(width + "x" + height, image.getWidth() + "x" + image.getHeight());
	}

	/** The fixture is what the scenario says: a grey channel holding this value and an alpha channel. */
	private static void assertGreyWithAlpha(int grey, byte[] png) {
		BufferedImage image = CropFixtures.decode(png);
		assertEquals(2, image.getRaster().getNumBands());
		assertTrue(image.getColorModel().hasAlpha());
		assertEquals(grey, image.getRaster().getSample(0, 0, 0));
	}

	/** A 64 by 64 JPEG of three components with these colours in the left and right half, each channel within 10. */
	private static void assertHalves(Color left, Color right, byte[] jpeg) {
		assertSize(64, 64, jpeg);
		assertEquals(3, JpegSegments.components(jpeg));
		BufferedImage image = CropFixtures.decode(jpeg);
		assertColour(left, image, 16, 32, 10);
		assertColour(right, image, 48, 32, 10);
	}

	private static void assertColour(Color expected, BufferedImage image, int x, int y, int tolerance) {
		Color actual = new Color(image.getRGB(x, y));
		String at = "pixel (" + x + ", " + y + ") is " + actual + ", expected " + expected;
		assertEquals(expected.getRed(), actual.getRed(), tolerance, at);
		assertEquals(expected.getGreen(), actual.getGreen(), tolerance, at);
		assertEquals(expected.getBlue(), actual.getBlue(), tolerance, at);
	}
}
