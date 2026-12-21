package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorDetail;

/** The race on the unique email index: a concurrent writer takes the address between the check and the update. */
class AccountEmailServiceTest {

	private final UserRepository users = mock(UserRepository.class);

	private final PasswordLinkService links = mock(PasswordLinkService.class);

	private final AccountEmailService service = new AccountEmailService(users, links);

	@Test
	@DisplayName("A duplicate key on the email update answers 409 EMAIL_TAKEN on the field email and issues no link")
	void aDuplicateKeyOnTheEmailUpdateAnswersEmailTaken() {
		// given an account with no password whose address is free at the check, and an update that hits the unique index
		UUID id = UUID.randomUUID();
		User user = User.create("old@example.com", "Mia", Role.STUDENT, null, "UTC", "en", Instant.now());
		when(users.findByIdForUpdate(id)).thenReturn(Optional.of(user));
		when(users.findByEmailIgnoreCase("new@example.com")).thenReturn(Optional.empty());
		doThrow(new DuplicateKeyException("users_email_key")).when(users).updateEmail(id, "new@example.com");

		// when the address is corrected
		ApiException e = assertThrows(ApiException.class,
				() -> service.correct(id, "new@example.com", UUID.randomUUID()));

		// then the result is 409 EMAIL_TAKEN on the field email
		assertEquals(HttpStatus.CONFLICT, e.status());
		assertEquals("EMAIL_TAKEN", e.code());
		assertEquals(List.of(new FieldErrorDetail("email", "EMAIL_TAKEN")), e.errors());
		// and no link is voided or issued
		verify(links, never()).invalidateLinks(any());
		verify(links, never()).issueSetPasswordLink(any(), any());
	}
}
