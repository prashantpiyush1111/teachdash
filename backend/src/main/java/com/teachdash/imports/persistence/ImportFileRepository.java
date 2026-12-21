package com.teachdash.imports.persistence;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.imports.domain.ImportFile;
import com.teachdash.imports.domain.ImportPage;

@Repository
public class ImportFileRepository {

	private final JdbcClient jdbc;

	public ImportFileRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	// STUB (import-upload pass 1): pass 2 inserts the file row and its page row.
	public void insert(ImportFile file, ImportPage page) {
		throw new UnsupportedOperationException("STUB");
	}
}
