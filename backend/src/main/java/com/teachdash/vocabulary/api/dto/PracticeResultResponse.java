package com.teachdash.vocabulary.api.dto;

import com.teachdash.vocabulary.domain.VocabularyPracticeService.CheckedAnswer;

public record PracticeResultResponse(
		boolean correct,
		String expected,
		int streak,
		boolean learned) {

	public static PracticeResultResponse from(CheckedAnswer checked) {
		return new PracticeResultResponse(checked.correct(), checked.expected(), checked.streak(), checked.learned());
	}

	@Override
	public String toString() {
		return "PracticeResultResponse[correct=" + correct + ", streak=" + streak + ", learned=" + learned + "]";
	}
}
