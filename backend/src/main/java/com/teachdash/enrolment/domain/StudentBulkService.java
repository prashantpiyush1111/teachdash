package com.teachdash.enrolment.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.accounts.domain.CreatedAccount;
import com.teachdash.accounts.domain.MailDelivery;
import com.teachdash.accounts.domain.MailDeliveryProperties;
import com.teachdash.accounts.domain.MailedAccount;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.enrolment.api.dto.BulkLineResult;
import com.teachdash.enrolment.api.dto.BulkRegisterResponse;
import com.teachdash.enrolment.api.dto.BulkStudentLine;
import com.teachdash.enrolment.api.dto.RegisterStudentRequest;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

/**
 * Adds students line by line through {@link StudentRegistrationService}. Not transactional itself: each line is
 * its own transaction, so a failed line rolls back alone.
 */
@Service
public class StudentBulkService {

	private static final Logger log = LoggerFactory.getLogger(StudentBulkService.class);

	private static final Set<String> LINE_CODES = Set.of(
			"EMAIL_TAKEN",
			"ALREADY_ENROLLED",
			"STUDENT_EXISTS",
			"RATE_LIMITED",
			"EMAIL_NOT_DELIVERABLE");

	private final StudentRegistrationService registration;
	private final MailDeliveryProperties delivery;
	private final Validator validator;

	StudentBulkService(
			StudentRegistrationService registration,
			MailDeliveryProperties delivery,
			Validator validator) {
		this.registration = registration;
		this.delivery = delivery;
		this.validator = validator;
	}

	public BulkRegisterResponse register(
			UUID teacherId,
			String timeZone,
			String nativeLanguage,
			List<BulkStudentLine> lines) {
		rejectBadLines(lines);
		List<BulkLineResult> results = new ArrayList<>(lines.size());
		int created = 0;
		for (int index = 0; index < lines.size(); index++) {
			BulkLineResult result = registerLine(teacherId, timeZone, nativeLanguage, index, lines.get(index));
			if (BulkLineResult.CREATED.equals(result.status())) {
				created++;
			}
			results.add(result);
		}
		return new BulkRegisterResponse(created, results.size() - created, results);
	}

	private static void rejectBadLines(List<BulkStudentLine> lines) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		for (int index = 0; index < lines.size(); index++) {
			BulkStudentLine line = lines.get(index);
			String field = "students[" + index + "]";
			if (line == null) {
				errors.add(new FieldErrorDetail(field, FieldErrorCodes.INVALID_TYPE));
			}
			else if (line.hasUnknownProperty()) {
				errors.add(new FieldErrorDetail(field, FieldErrorCodes.UNKNOWN_FIELD));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
	}

	private BulkLineResult registerLine(
			UUID teacherId,
			String timeZone,
			String nativeLanguage,
			int index,
			BulkStudentLine line) {
		RegisterStudentRequest request = new RegisterStudentRequest(line.name(), line.email(), timeZone,
				nativeLanguage);
		Set<ConstraintViolation<RegisterStudentRequest>> violations = validator.validate(request);
		if (!violations.isEmpty()) {
			List<FieldErrorDetail> errors = ApiException.validation(violations).errors();
			return BulkLineResult.failed(index, request.email(), "VALIDATION_FAILED", errors, null);
		}
		try {
			return add(teacherId, index, request);
		}
		catch (ApiException e) {
			if (e.status() == HttpStatus.UNAUTHORIZED) {
				throw e;
			}
			if (LINE_CODES.contains(e.code())) {
				return BulkLineResult.failed(index, request.email(), e.code(), e.errors(), e.retryAfterSeconds());
			}
			log.error("Bulk line {} failed with {} {}", index, e.status(), e.code());
		}
		catch (RuntimeException e) {
			// The message may carry an address or a link, so only the type is logged (constitution section 5).
			log.error("Bulk line {} failed with {}", index, e.getClass().getName());
		}
		return BulkLineResult.failed(index, request.email(), "INTERNAL_ERROR", null, null);
	}

	private BulkLineResult add(UUID teacherId, int index, RegisterStudentRequest request) {
		if (delivery.delivery() == MailDelivery.SMTP) {
			MailedAccount mailed = registration.registerMailed(
					teacherId, request.name(), request.email(), request.timeZone(), request.nativeLanguage());
			return BulkLineResult.created(index, request.email(), mailed.id(), mailed.mailedTo(), null);
		}
		CreatedAccount account = registration.register(
				teacherId, request.name(), request.email(), request.timeZone(), request.nativeLanguage());
		return BulkLineResult.created(index, request.email(), account.id(), null, account.setPasswordLink());
	}
}
