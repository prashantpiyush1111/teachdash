package com.teachdash.mail.domain;

/** Who triggered a mail; a teacher's mails to one address are limited more tightly than an admin's. */
public enum MailOrigin {
	ADMIN,
	TEACHER
}
