package com.teachdash.vocabulary.domain;

import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.vocabulary.domain.VocabularyService.NewEntry;
import com.teachdash.vocabulary.support.TeacherVocabularyApiTest;

/** The teacher create method ignores a lesson and an item in its request, which the HTTP body cannot carry. */
class TeacherCreateServiceTest extends TeacherVocabularyApiTest {

	@Autowired
	private VocabularyService vocabularyService;

	@Test
	void theServiceStoresNullLessonAndItemForATeacherEntryEvenWhenTheRequestHoldsBoth() {
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacher, "English B1", "ru", "en");
		UUID anna = assignedStudent(teacher, english, "Anna", "anna@example.com", "ru");
		OpenLesson lesson = openLessonWithItem(teacher, english, anna, "Fruit", 1);

		NewEntry withIds = new NewEntry(english, lesson.lessonId(), lesson.itemId(), "grape", "виноград", null);
		UUID id = vocabularyService.createByTeacher(teacher, anna, withIds).id();

		Map<String, Object> row = jdbc.sql("select lesson_id, item_id from vocabulary_entries where id = :id")
				.param("id", id).query().singleRow();
		assertNull(row.get("lesson_id"));
		assertNull(row.get("item_id"));
	}
}
