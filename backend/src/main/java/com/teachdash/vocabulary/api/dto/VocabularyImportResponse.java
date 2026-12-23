package com.teachdash.vocabulary.api.dto;

import java.util.List;

import com.teachdash.vocabulary.domain.VocabularyImportService;

public record VocabularyImportResponse(
		List<VocabularyEntryResponse> added,
		List<Skipped> skipped,
		List<Rejected> rejected) {

	public record Skipped(
			int line,
			String reason) {
	}

	public record Rejected(
			int line,
			String field,
			String code) {
	}

	public static VocabularyImportResponse from(VocabularyImportService.Result result) {
		return new VocabularyImportResponse(
				result.added().stream().map(VocabularyEntryResponse::from).toList(),
				result.skipped().stream().map(line -> new Skipped(line, "DUPLICATE")).toList(),
				result.rejected().stream().map(r -> new Rejected(r.line(), r.field(), r.code())).toList());
	}

	@Override
	public String toString() {
		return "VocabularyImportResponse[added=" + added.size() + ", skipped=" + skipped.size() + ", rejected="
				+ rejected.size() + "]";
	}
}
