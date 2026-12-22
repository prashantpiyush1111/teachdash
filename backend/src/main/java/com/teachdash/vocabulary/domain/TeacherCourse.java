package com.teachdash.vocabulary.domain;

import java.util.UUID;

/** A course of the teacher where an entry for the student is allowed. */
public record TeacherCourse(
		UUID id,
		String title,
		String targetLanguage) {
}
