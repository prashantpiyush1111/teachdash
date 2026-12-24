package com.teachdash.imports.api;

import static com.teachdash.imports.support.SentRequests.answers;
import static com.teachdash.imports.support.SentRequests.openedBeforeAnswer;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.imports.support.BlockingImportStorageConfig;
import com.teachdash.imports.support.BlockingImportStorageConfig.BlockingImportStorage;
import com.teachdash.imports.support.HeldProvider;
import com.teachdash.imports.support.ImportExtractApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.imports.support.SentRequests;
import com.teachdash.imports.support.StreamGate;
import com.teachdash.support.FakeLlmClient;

import io.restassured.response.Response;

/** content-import R19-S4: the running crops and the running extractions of a teacher. */
@Import(BlockingImportStorageConfig.class)
class ImportExtractCropLimitTest extends ImportExtractApiTest {

	/** 40 by 40 pixels of the 400 by 200 page. */
	private static final String SMALL_CROP = rect("0", "0", "0.1", "0.2");

	@MockitoSpyBean
	private FakeLlmClient spiedProvider;

	@Autowired
	private BlockingImportStorage storage;

	@BeforeEach
	void resetStorage() {
		storage.reset();
	}

	private String keyOf(UUID importId) {
		return importRows().stream()
				.filter(row -> row.id().equals(importId))
				.map(ImportRow::storageKey)
				.findFirst()
				.orElseThrow();
	}

	@Test
	@DisplayName("[content-import/R19-S4] Crops and extractions of a teacher count separately")
	void cropsAndExtractionsOfATeacherCountSeparately() throws Exception {
		// given teacher A with a course and two imports, held provider calls and page streams that can block
		Scene a = scene("a@example.com");
		UUID secondImport = importOf(a.teacherId(), ImportFixtures.png(400, 200), 400, 200);
		String cropPath = cropPath(a.importId(), 1);

		// when
		boolean extractionsHeld;
		List<String> cropsDuringExtractions;
		List<String> heldExtractions;
		List<String> thirdCrop;
		boolean extractionLetThrough;
		List<String> extraction;
		List<String> heldCrops;
		try (SentRequests sent = new SentRequests(storage::reset);
				HeldProvider provider = new HeldProvider(spiedProvider)) {
			provider.hold(2);
			CompletableFuture<Response> firstExtraction = sent.post(a.client(), a.path(), a.body());
			CompletableFuture<Response> secondExtraction = sent.post(a.client(), a.path(), a.body());
			extractionsHeld = provider.awaitHeld(2);
			cropsDuringExtractions = answers(List.of(sent.post(a.client(), cropPath, SMALL_CROP)));
			cropsDuringExtractions.addAll(answers(List.of(sent.post(a.client(), cropPath, SMALL_CROP))));
			willAnswer(theory("text"));
			willAnswer(theory("text"));
			provider.release();
			heldExtractions = answers(List.of(firstExtraction, secondExtraction));

			StreamGate gate = storage.hold(keyOf(a.importId()));
			CompletableFuture<Response> firstCrop = sent.post(a.client(), cropPath, SMALL_CROP);
			assertTrue(gate.awaitReaderOf(firstCrop), "the first crop was not held on its page stream");
			CompletableFuture<Response> secondCrop = sent.post(a.client(), cropPath, SMALL_CROP);
			assertTrue(gate.awaitReaderOf(secondCrop), "the second crop was not held on its page stream");
			thirdCrop = answers(List.of(sent.post(a.client(), cropPath, SMALL_CROP)));
			willAnswer(theory("text"));
			// the extraction waits for the cropper behind the two crops, so the open of its page shows it was let through
			CompletableFuture<Void> opened = storage.nextOpenOf(keyOf(secondImport));
			CompletableFuture<Response> further = sent.post(
					a.client(), extractPath(secondImport, 1), extractBody(a.course(), FULL, "theory"));
			extractionLetThrough = openedBeforeAnswer(opened, further);
			gate.release();
			extraction = answers(List.of(further));
			heldCrops = answers(List.of(firstCrop, secondCrop));
		}

		// then
		assertTrue(extractionsHeld, "two provider calls never started");
		assertEquals(List.of("201", "201"), cropsDuringExtractions);
		assertEquals(List.of("200", "200"), heldExtractions);
		assertEquals(List.of("429 RATE_LIMITED, Retry-After 30"), thirdCrop);
		assertTrue(extractionLetThrough, "the extraction was refused or never opened its page");
		assertEquals(List.of("200"), extraction);
		assertEquals(List.of("201", "201"), heldCrops);
	}
}
