package com.teachdash.imports.domain;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.teachdash.media.domain.DiskFileStorage;

@Configuration(proxyBeanMethods = false)
class ImportStorageConfig {

	@Bean
	ImportStorage importStorage(@Value("${teachdash.import.dir:/data/imports}") String dir) {
		return new ImportStorage(new DiskFileStorage(dir));
	}
}
