package com.teachdash.mail.domain;

import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.jobs.domain.JobQueue;

/** Renders one mail and writes a mail.send job in the caller's transaction. */
@Service
public class MailService {

	private static final Pattern SINGLE_ADDRESS = Pattern
			.compile("[^\\s,;:<>()\\[\\]\"\\\\@]+@[^\\s,;:<>()\\[\\]\"\\\\@]+");
	private static final int MAX_ADDRESS_LENGTH = 320;

	private final JobQueue queue;
	private final MailTemplates templates;
	private final MailThrottle throttle;
	private final Clock clock;

	public MailService(JobQueue queue, MailTemplates templates, MailThrottle throttle, Clock clock) {
		this.queue = queue;
		this.templates = templates;
		this.throttle = throttle;
		this.clock = clock;
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public void enqueue(String to, String template, MailLocale locale, Map<String, String> params) {
		enqueue(to, template, locale, params, MailOrigin.ADMIN);
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public void enqueue(
			String to, String template, MailLocale locale, Map<String, String> params, MailOrigin origin) {
		send(to, template, locale, params, origin);
	}

	/** As above; {@code throttled=false} skips the per-address throttle, for the self-service reset only. */
	@Transactional(propagation = Propagation.MANDATORY)
	public void enqueue(
			String to, String template, MailLocale locale, Map<String, String> params, boolean throttled) {
		send(to, template, locale, params, throttled ? MailOrigin.ADMIN : null);
	}

	private void send(
			String to, String template, MailLocale locale, Map<String, String> params, MailOrigin origin) {
		if (to == null || to.length() > MAX_ADDRESS_LENGTH || !SINGLE_ADDRESS.matcher(to).matches()) {
			throw new IllegalArgumentException("The mail recipient must be exactly one address");
		}
		MailTemplates.Rendered rendered = templates.render(template, locale == null ? MailLocale.EN : locale, params);
		if (origin != null) {
			throttle.check(to, origin);
		}
		Map<String, String> payload = new LinkedHashMap<>();
		payload.put("to", to);
		payload.put("subject", rendered.subject());
		payload.put("body", rendered.body());
		payload.put("template", template);
		queue.enqueue(MailSendHandler.TYPE, payload, clock.instant());
	}

	/** Deletes the queued and running mail.send jobs to the address, ignoring case; returns how many. */
	@Transactional(propagation = Propagation.MANDATORY)
	public int cancelPending(String to) {
		return queue.cancelPendingByRecipient(MailSendHandler.TYPE, to);
	}
}
