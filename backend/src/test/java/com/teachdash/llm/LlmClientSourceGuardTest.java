package com.teachdash.llm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

import com.teachdash.llm.support.LlmUsageTestBase;

/** llm R4-S13: feature code cannot reach the unmetered client. */
class LlmClientSourceGuardTest extends LlmUsageTestBase {

	private static final Path SOURCES = Path.of("src/main/java");

	private static final Path LLM_PACKAGE = Path.of("com/teachdash/llm");

	private static final Pattern UNMETERED = Pattern.compile("\\b(LlmClient|HttpLlmClient)\\b");

	@Autowired
	private ApplicationContext context;

	/** The java files of the root, outside the llm package, that name the unmetered client; paths from the root. */
	private static List<Path> offenders(Path root) {
		try (Stream<Path> files = Files.walk(root)) {
			return files.filter(file -> file.toString().endsWith(".java"))
					.filter(file -> !root.relativize(file).startsWith(LLM_PACKAGE))
					.filter(file -> UNMETERED.matcher(read(file)).find())
					.map(root::relativize)
					.sorted()
					.toList();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static String read(Path file) {
		try {
			return Files.readString(file);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static void write(Path file, String text) throws IOException {
		Files.createDirectories(file.getParent());
		Files.writeString(file, text);
	}

	@Test
	@DisplayName("[llm/R4-S13] Only the llm package can reach the unmetered client")
	void onlyTheLlmPackageReachesTheUnmeteredClient(@TempDir Path sample) throws IOException {
		// given the backend's production sources and the started application, and a sample tree that breaks the rule
		write(sample.resolve("com/teachdash/imports/Uses.java"), "class Uses { LlmClient client; }");
		write(sample.resolve("com/teachdash/imports/UsesHttp.java"), "class UsesHttp { HttpLlmClient client; }");
		write(sample.resolve("com/teachdash/imports/Metered.java"), "class Metered { MeteredLlmClient client; }");
		write(sample.resolve("com/teachdash/llm/Own.java"), "class Own { LlmClient client; }");

		// when the sources outside the llm package and the client beans are inspected
		List<Path> found = offenders(SOURCES);
		List<Path> foundInSample = offenders(sample);
		String[] clientBeans = context.getBeanNamesForType(LlmClient.class);
		String[] meteredBeans = context.getBeanNamesForType(MeteredLlmClient.class);

		// then
		assertTrue(Files.isRegularFile(SOURCES.resolve(LLM_PACKAGE).resolve("LlmClient.java")));
		assertEquals(List.of(
				Path.of("com/teachdash/imports/Uses.java"),
				Path.of("com/teachdash/imports/UsesHttp.java")), foundInSample);
		assertEquals(List.of(), found);
		assertFalse(LlmClient.class.isAssignableFrom(MeteredLlmClient.class));
		assertEquals(1, meteredBeans.length);
		assertEquals(1, clientBeans.length);
	}
}
