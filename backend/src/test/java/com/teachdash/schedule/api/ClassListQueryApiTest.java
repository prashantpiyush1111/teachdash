package com.teachdash.schedule.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.slf4j.LoggerFactory;

import com.teachdash.media.support.LogCapture;
import com.teachdash.schedule.support.ScheduleApiTest;
import com.teachdash.support.TestClient;

import io.restassured.path.json.JsonPath;

/**
 * schedule R2 and R3: query strings that are undecodable or hold odd parameter names. An HTTP client would re-encode
 * or refuse them, so each request line is written to a raw socket exactly as it stands here.
 */
class ClassListQueryApiTest extends ScheduleApiTest {

	private static final Duration TIMEOUT = Duration.ofSeconds(10);

	private static final String LOG_CONTROL = "log-capture-control";

	/** The whole response as received, and its status and body. */
	private record RawResponse(
			int status,
			String whole,
			String body) {
	}

	/** HTTP/1.0, so the body is not chunked and ends when the server closes the connection. */
	private RawResponse send(TestClient client, String requestLine) {
		String head = requestLine + "\r\nHost: localhost:" + port + "\r\nCookie: SESSION=" + client.cookie("SESSION")
				+ "\r\n\r\n";
		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress("localhost", port), (int) TIMEOUT.toMillis());
			socket.setSoTimeout((int) TIMEOUT.toMillis());
			OutputStream out = socket.getOutputStream();
			out.write(head.getBytes(StandardCharsets.US_ASCII));
			out.flush();
			String whole = new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
			return new RawResponse(Integer.parseInt(whole.substring(9, 12)), whole,
					whole.substring(whole.indexOf("\r\n\r\n") + 4));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** 400 MALFORMED_REQUEST without errors, and the whole response holds none of the sent text. */
	private static Executable malformed(RawResponse response, String sent) {
		return () -> assertAll(sent,
				() -> assertEquals(400, response.status(), response.whole()),
				() -> assertEquals("MALFORMED_REQUEST", JsonPath.from(response.body()).getString("code")),
				() -> assertFalse(JsonPath.from(response.body()).getMap("$").containsKey("errors"), response.whole()),
				() -> assertFalse(response.whole().contains(sent), response.whole()));
	}

	private static Executable withClass(RawResponse response, UUID id) {
		return () -> {
			assertEquals(200, response.status(), response.whole());
			assertEquals(List.of(id.toString()), JsonPath.from(response.body()).getList("id"));
		};
	}

	/** The log holds the control line, so the capture works, and none of the sent texts. */
	private static Executable notLogged(String log, String... sent) {
		return () -> {
			assertTrue(log.contains(LOG_CONTROL), "The log capture holds no control line");
			List<Executable> absent = new ArrayList<>();
			for (String text : sent) {
				absent.add(() -> assertFalse(log.contains(text), "The log holds " + text));
			}
			assertAll(absent);
		};
	}

	private static void logControlLine() {
		LoggerFactory.getLogger(ClassListQueryApiTest.class).warn(LOG_CONTROL);
	}

	@Test
	@DisplayName("[schedule/R2-S8] An undecodable query is malformed, and other parameter names are ignored")
	void anUndecodableQueryIsMalformedAndOtherParameterNamesAreIgnored() {
		// given a logged-in teacher A with a student and a class in March 2026
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		UUID annasClass = insertClass(teacher, anna, "2026-03-05T10:00:00Z");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A lists March 2026 with each query, sent as written here
		RawResponse from;
		RawResponse to;
		RawResponse note;
		RawResponse oddNames;
		String log;
		try (LogCapture capture = new LogCapture()) {
			from = send(client,
					"GET /api/teacher/classes?from=secret1%zz&to=2026-03-31T00:00:00Z HTTP/1.0");
			to = send(client,
					"GET /api/teacher/classes?from=2026-03-01T00:00:00Z&to=secret2%ED%A0%80 HTTP/1.0");
			note = send(client,
					"GET /api/teacher/classes?from=2026-03-01T00:00:00Z&to=2026-03-31T00:00:00Z&note=secret3%zz HTTP/1.0");
			oddNames = send(client,
					"GET /api/teacher/classes?from=2026-03-01T00:00:00Z&to=2026-03-31T00:00:00Z&a%00=1&b%0A=1&c%EF%BF%BF=1 HTTP/1.0");
			logControlLine();
			log = capture.text();
		}

		// then the first three are 400 MALFORMED_REQUEST echoing and logging nothing, the last is 200 with the class
		assertAll(
				malformed(from, "secret1"),
				malformed(to, "secret2"),
				malformed(note, "secret3"),
				notLogged(log, "secret1", "secret2", "secret3"),
				withClass(oddNames, annasClass));
	}

	@Test
	@DisplayName("[schedule/R3-S6] The student's undecodable query and other parameter names")
	void theStudentsUndecodableQueryAndOtherParameterNames() {
		// given a logged-in student with a class in March 2026
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		UUID annasClass = insertClass(teacher, anna, "2026-03-05T10:00:00Z");
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists March 2026 with each query, sent as written here
		RawResponse from;
		RawResponse to;
		RawResponse note;
		RawResponse oddNames;
		String log;
		try (LogCapture capture = new LogCapture()) {
			from = send(client,
					"GET /api/student/classes?from=secret1%zz&to=2026-03-31T00:00:00Z HTTP/1.0");
			to = send(client,
					"GET /api/student/classes?from=2026-03-01T00:00:00Z&to=secret2%ED%A0%80 HTTP/1.0");
			note = send(client,
					"GET /api/student/classes?from=2026-03-01T00:00:00Z&to=2026-03-31T00:00:00Z&note=secret3%zz HTTP/1.0");
			oddNames = send(client,
					"GET /api/student/classes?from=2026-03-01T00:00:00Z&to=2026-03-31T00:00:00Z&a%00=1&b%0A=1&c%EF%BF%BF=1 HTTP/1.0");
			logControlLine();
			log = capture.text();
		}

		// then the first three are 400 MALFORMED_REQUEST echoing and logging nothing, the last is 200 with the class
		assertAll(
				malformed(from, "secret1"),
				malformed(to, "secret2"),
				malformed(note, "secret3"),
				notLogged(log, "secret1", "secret2", "secret3"),
				withClass(oddNames, annasClass));
	}

	@Test
	@DisplayName("An undecodable query of another endpoint (the teacher's student list) is malformed too")
	void anUndecodableQueryOfAnotherEndpointIsMalformedToo() {
		// given a logged-in teacher
		teacher("Teacher A", "a@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when the teacher searches students with an undecodable query
		RawResponse response;
		String log;
		try (LogCapture capture = new LogCapture()) {
			response = send(client, "GET /api/teacher/students?q=secret4%zz HTTP/1.0");
			logControlLine();
			log = capture.text();
		}

		// then it is 400 MALFORMED_REQUEST, echoing and logging nothing
		assertAll(
				malformed(response, "secret4"),
				notLogged(log, "secret4"));
	}
}
