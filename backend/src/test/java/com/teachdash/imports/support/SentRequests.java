package com.teachdash.imports.support;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * POSTs sent from other threads, so that a request that waits where it should be answered fails the test and does not
 * hang it. Close runs the given release of whatever holds them and waits until every request is over.
 */
public final class SentRequests implements AutoCloseable {

	private static final int ANSWER_SECONDS = 10;

	private static final int END_SECONDS = 60;

	private final ExecutorService executor = Executors.newCachedThreadPool();

	private final Runnable release;

	public SentRequests(Runnable release) {
		this.release = release;
	}

	public CompletableFuture<Response> post(TestClient client, String path, String body) {
		TestClient own = client.snapshot();
		return CompletableFuture.supplyAsync(() -> own.post(path, body), executor);
	}

	/**
	 * The status of each answer, for a refusal with its code and, when there is one, its Retry-After. All requests
	 * share one time limit.
	 */
	public static List<String> answers(List<? extends Future<Response>> requests) throws InterruptedException {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(ANSWER_SECONDS);
		List<String> answers = new ArrayList<>();
		for (Future<Response> request : requests) {
			try {
				answers.add(describe(request.get(deadline - System.nanoTime(), TimeUnit.NANOSECONDS)));
			}
			catch (TimeoutException e) {
				answers.add("no answer");
			}
			catch (ExecutionException e) {
				throw new AssertionError("The request failed", e);
			}
		}
		return answers;
	}

	/** True when the page is opened; false when the request ends without that or the time limit passes. */
	public static boolean openedBeforeAnswer(CompletableFuture<Void> opened, CompletableFuture<Response> request)
			throws InterruptedException {
		try {
			CompletableFuture.anyOf(opened, request).get(ANSWER_SECONDS, TimeUnit.SECONDS);
		}
		catch (TimeoutException e) {
			return false;
		}
		catch (ExecutionException e) {
			throw new AssertionError("The request failed", e);
		}
		return opened.isDone();
	}

	private static String describe(Response response) {
		if (response.statusCode() < 400) {
			return String.valueOf(response.statusCode());
		}
		String answer = response.statusCode() + " " + response.jsonPath().getString("code");
		String retryAfter = response.header("Retry-After");
		return retryAfter == null ? answer : answer + ", Retry-After " + retryAfter;
	}

	@Override
	public void close() throws InterruptedException {
		release.run();
		executor.shutdown();
		if (!executor.awaitTermination(END_SECONDS, TimeUnit.SECONDS)) {
			executor.shutdownNow();
			throw new AssertionError("A sent request did not end within " + END_SECONDS + " s");
		}
	}
}
