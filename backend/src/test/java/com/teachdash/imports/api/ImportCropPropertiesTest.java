package com.teachdash.imports.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

import com.teachdash.TeachdashApplication;
import com.teachdash.imports.domain.CropRect;
import com.teachdash.imports.domain.PageCropper;
import com.teachdash.imports.support.Attempt;
import com.teachdash.imports.support.CropFixtures;
import com.teachdash.imports.support.ImportApiTest;
import com.teachdash.imports.support.ImportFixtures;
import com.teachdash.imports.support.JpegSegments;

/** content-import R18-S5: the application is started again with other crop properties, with no test profile. */
class ImportCropPropertiesTest extends ImportApiTest {

	private static final String SIDE = "teachdash.import.extract-max-side";

	private static final String QUALITY = "teachdash.import.extract-jpeg-quality";

	@Autowired
	private Environment environment;

	@Test
	@DisplayName("[content-import/R18-S5] The cap and the quality come from configuration, and a bad value stops the start")
	void capAndQualityComeFromConfiguration() {
		// given a 400 by 200 pixel page
		byte[] page = ImportFixtures.png(400, 200);

		// when the application starts with no crop properties, then with the side 100 and the quality 50, and each
		// crops the whole page; and then it starts with each boundary value and each value beyond it
		Attempt<byte[]> byDefault = croppedBy(Map.of(), page);
		Attempt<byte[]> configured = croppedBy(Map.of(SIDE, "100", QUALITY, "50"), page);
		Throwable smallestSide = startFailure(Map.of(SIDE, "32"));
		Throwable smallestQuality = startFailure(Map.of(QUALITY, "1"));
		Throwable largestQuality = startFailure(Map.of(QUALITY, "100"));
		Throwable sideTooSmall = startFailure(Map.of(SIDE, "31"));
		Throwable qualityTooLow = startFailure(Map.of(QUALITY, "0"));
		Throwable qualityTooHigh = startFailure(Map.of(QUALITY, "101"));

		// then the first crop is 400 by 200 with the quantisation tables the JDK writes at quality 85
		assertCrop(400, 200, 85, byDefault.returned());
		// and the second 100 by 50 with those of quality 50
		assertCrop(100, 50, 50, configured.returned());
		// and 32, 1 and 100 start
		assertNull(smallestSide);
		assertNull(smallestQuality);
		assertNull(largestQuality);
		// and 31, 0 and 101 fail the start with a message naming the property
		assertNamed(SIDE, sideTooSmall);
		assertNamed(QUALITY, qualityTooLow);
		assertNamed(QUALITY, qualityTooHigh);
	}

	private static void assertCrop(int width, int height, int quality, byte[] jpeg) {
		BufferedImage image = CropFixtures.decode(jpeg);
		assertEquals(width + "x" + height, image.getWidth() + "x" + image.getHeight());
		assertEquals(
				JpegSegments.quantisationTables(JpegSegments.jdkJpegOfQuality(quality)),
				JpegSegments.quantisationTables(jpeg));
	}

	private static void assertNamed(String property, Throwable failure) {
		assertNotNull(failure, "the application started with a bad " + property);
		StringBuilder messages = new StringBuilder();
		for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
			messages.append(cause.getMessage()).append('\n');
		}
		assertTrue(messages.toString().contains(property), messages.toString());
	}

	/** The crop of the whole page by the application started with these properties. */
	private Attempt<byte[]> croppedBy(Map<String, String> properties, byte[] page) {
		try (ConfigurableApplicationContext app = start(properties)) {
			PageCropper cropper = app.getBean(PageCropper.class);
			return Attempt.of(() -> cropper.crop(() -> new ByteArrayInputStream(page), new CropRect(0, 0, 1, 1)));
		}
	}

	/** What stopped the start of the application with these properties, or null when it started. */
	private Throwable startFailure(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = start(properties)) {
			return null;
		}
		catch (Exception e) {
			return e;
		}
	}

	private ConfigurableApplicationContext start(Map<String, String> properties) {
		List<String> all = new ArrayList<>(List.of(
				"server.port=0",
				"spring.main.banner-mode=off",
				"spring.datasource.url=" + environment.getProperty("spring.datasource.url"),
				"spring.datasource.username=" + environment.getProperty("spring.datasource.username"),
				"spring.datasource.password=" + environment.getProperty("spring.datasource.password"),
				"teachdash.media.dir=" + environment.getProperty("teachdash.media.dir"),
				"teachdash.import.dir=" + importRoot(),
				"teachdash.media.cleanup.enabled=false",
				"teachdash.import.cleanup.enabled=false",
				"teachdash.llm.usage-cleanup.enabled=false",
				"teachdash.translation.cleanup.enabled=false",
				"APP_BASE_URL=" + environment.getProperty("APP_BASE_URL")));
		properties.forEach((name, value) -> all.add(name + "=" + value));
		return new SpringApplicationBuilder(TeachdashApplication.class)
				.web(WebApplicationType.SERVLET)
				.properties(all.toArray(String[]::new))
				.run();
	}
}
