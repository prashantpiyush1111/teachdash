package com.teachdash.vocabulary.api.dto;

import java.util.List;
import java.util.UUID;

import com.teachdash.vocabulary.domain.TeacherCourse;

public record TeacherVocabularyCoursesResponse(
		String nativeLanguage,
		List<Course> courses) {

	public record Course(
			UUID id,
			String title,
			String targetLanguage) {
	}

	public static TeacherVocabularyCoursesResponse from(String nativeLanguage, List<TeacherCourse> courses) {
		return new TeacherVocabularyCoursesResponse(
				nativeLanguage,
				courses.stream().map(c -> new Course(c.id(), c.title(), c.targetLanguage())).toList());
	}
}
