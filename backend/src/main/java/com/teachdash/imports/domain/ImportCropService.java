package com.teachdash.imports.domain;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;
import com.teachdash.media.domain.MediaFile;
import com.teachdash.media.domain.MediaService;

/**
 * Saves a rectangle of an imported page as a library image of the teacher. Not transactional: no database connection is
 * held while the image is read, decoded and encoded.
 */
@Service
public class ImportCropService {

	private static final Logger log = LoggerFactory.getLogger(ImportCropService.class);

	private final ImportService imports;
	private final PageCropper cropper;
	private final MediaService media;

	ImportCropService(ImportService imports, PageCropper cropper, MediaService media) {
		this.imports = imports;
		this.cropper = cropper;
		this.media = media;
	}

	public MediaFile crop(UUID teacherId, UUID importId, int n, CropRect rect) {
		MediaFile saved = media.storeBytes(teacherId, cut(teacherId, importId, n, rect));
		log.info("Stored a crop of page {} of import {} as media {}, {} bytes",
				n, importId, saved.id(), saved.sizeBytes());
		return saved;
	}

	/** The page is scoped by the teacher; its stream is closed before the result is stored. */
	private byte[] cut(UUID teacherId, UUID importId, int n, CropRect rect) {
		ImportService.PageImage page = imports.openPage(teacherId, importId, n);
		try (InputStream content = page.content()) {
			return cropper.crop(() -> content, rect);
		}
		catch (ApiException e) {
			if (ApiException.PAGE_UNREADABLE.equals(e.code())) {
				log.info("Crop of page {} of import {} refused: {}", n, importId, e.code());
			}
			throw e;
		}
		catch (IOException e) {
			// The message can hold the storage path, so only the class name reaches the 500 log.
			throw new UncheckedIOException("import storage failed", new IOException(e.getClass().getSimpleName()));
		}
	}
}
