package com.teachdash.mail.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

/** At most a few mails per recipient within a window; state is per process. */
@Component
public class MailThrottle {

	private record Window(
			Instant start,
			int total,
			int teacher) {
	}

	private final Clock clock;
	private final MailProperties.Throttle limit;
	private final Map<String, Window> windows = new HashMap<>();

	public MailThrottle(Clock clock, MailProperties properties) {
		this.clock = clock;
		this.limit = properties.throttle();
	}

	public synchronized void check(String to, MailOrigin origin) {
		Instant now = clock.instant();
		Duration window = limit.window();
		windows.values().removeIf(entry -> !now.isBefore(entry.start().plus(window)));
		String key = to.toLowerCase(Locale.ROOT);
		boolean teacher = origin == MailOrigin.TEACHER;
		Window current = windows.get(key);
		if (current == null) {
			windows.put(key, new Window(now, 1, teacher ? 1 : 0));
			return;
		}
		if (current.total() >= limit.max() || teacher && current.teacher() >= limit.teacherMax()) {
			long millis = Duration.between(now, current.start().plus(window)).toMillis();
			throw ApiException.rateLimited(Math.max(1, (millis + 999) / 1000));
		}
		windows.put(key, new Window(current.start(), current.total() + 1, current.teacher() + (teacher ? 1 : 0)));
	}
}
