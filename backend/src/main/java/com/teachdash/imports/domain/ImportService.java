package com.teachdash.imports.domain;

import java.io.IOException;
import java.io.InputStream;
import java.io.FilterInputStream;
import java.io.UncheckedIOException;
import java.nio.file.NoSuchFileException;
import java.time.Clock;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.imports.persistence.ImportFileRepository;
import com.teachdash.media.domain.FileStorage;
import com.teachdash.media.domain.MediaSniffer;

@Service
public class ImportService {

	private static final Logger log = LoggerFactory.getLogger(ImportService.class);

	/** Enough for every signature. */
	private static final int HEAD_BYTES = 64;

	private static final Set<String> TYPES = Set.of("image/jpeg", "image/png");

	static {
		// The reader gets a memory-backed stream, so no temp file is made for it.
		ImageIO.setUseCache(false);
	}

	/** An import with its pages. */
	public record Detail(
			ImportFile file,
			List<ImportPage> pages) {
	}

	/** The limits and the usage of one teacher. */
	public record Limits(
			List<String> types,
			long maxBytes,
			long quotaBytes,
			long usedBytes,
			long maxImports,
			long usedImports,
			long retentionDays) {
	}

	/** The stored bytes of a page and their type. */
	public record PageImage(
			String contentType,
			long sizeBytes,
			InputStream content) {
	}

	private final ImportFileRepository imports;
	private final UserRepository users;
	private final MediaSniffer sniffer;
	private final ImportStorage storage;
	private final Clock clock;
	private final TransactionTemplate transaction;
	private final long imageMaxBytes;
	private final long quotaBytes;
	private final long maxImports;
	private final long maxPixels;
	private final Duration retention;

	ImportService(
			ImportFileRepository imports,
			UserRepository users,
			MediaSniffer sniffer,
			ImportStorage storage,
			Clock clock,
			PlatformTransactionManager transactionManager,
			@Value("${teachdash.import.image-max-bytes:10485760}") long imageMaxBytes,
			@Value("${teachdash.import.quota-bytes:209715200}") long quotaBytes,
			@Value("${teachdash.import.max-imports:100}") long maxImports,
			@Value("${teachdash.import.max-pixels:40000000}") long maxPixels,
			@Value("${teachdash.import.retention:14d}") Duration retention) {
		this.imports = imports;
		this.users = users;
		this.sniffer = sniffer;
		this.storage = storage;
		this.clock = clock;
		this.transaction = new TransactionTemplate(transactionManager);
		this.imageMaxBytes = imageMaxBytes;
		this.quotaBytes = quotaBytes;
		this.maxImports = maxImports;
		this.maxPixels = maxPixels;
		this.retention = retention;
	}

	public Duration retention() {
		return retention;
	}

	public ImportFile upload(UUID teacherId, MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw ApiException.required("file");
		}
		long size = file.getSize();
		String contentType = sniffer.sniff(readHead(file), file)
				.map(MediaSniffer.Match::contentType)
				.filter(TYPES::contains)
				.orElseThrow(ApiException::unsupportedFileType);
		int[] dimensions = readDimensions(file);
		if (size > imageMaxBytes) {
			throw ApiException.fileTooLarge(imageMaxBytes);
		}
		// Not locked: only rejects early, with no write; the locked check below is the authority.
		requireRoom(teacherId, size);

		String key = newStorageKey();
		FileStorage.Stored stored;
		try (InputStream in = file.getInputStream()) {
			stored = storage.put(key, in);
		}
		catch (IOException e) {
			throw storageFailure(e);
		}
		UUID id = UUID.randomUUID();
		ImportFile saved = new ImportFile(
				id,
				teacherId,
				contentType,
				stored.sizeBytes(),
				stored.sha256(),
				key,
				clock.instant().truncatedTo(ChronoUnit.MILLIS));
		ImportPage page = new ImportPage(id, 1, dimensions[0], dimensions[1], key, stored.sizeBytes());
		AtomicBoolean callbackDone = new AtomicBoolean();
		try {
			transaction.executeWithoutResult(status -> {
				// The row lock serialises the quota check and the insert of one teacher's parallel uploads.
				users.findActiveByIdForUpdate(teacherId)
						.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
				requireRoom(teacherId, stored.sizeBytes());
				imports.insert(saved, page);
				callbackDone.set(true);
			});
		}
		catch (RuntimeException e) {
			if (callbackDone.get()) {
				// The commit itself failed: it may have gone through, so the bytes stay for the sweep.
				log.warn("The commit of an import upload failed, keeping its bytes");
			}
			else {
				deleteQuietly(key);
			}
			throw e;
		}
		return saved;
	}

	public PagedResponse<ImportFileRepository.Listed> list(UUID teacherId, int page, int size) {
		return new PagedResponse<>(
				imports.list(teacherId, size, (long) page * size),
				imports.count(teacherId));
	}

	public Detail get(UUID teacherId, UUID id) {
		ImportFile file = imports.find(teacherId, id).orElseThrow(ApiException::notFound);
		return new Detail(file, imports.pages(id));
	}

	/** The bytes of a page; a page that does not exist, or whose bytes are missing, is a 404. The caller closes the stream. */
	public PageImage openPage(UUID teacherId, UUID id, int n) {
		Detail detail = get(teacherId, id);
		ImportPage page = page(detail, n);
		try {
			if (!storage.exists(page.storageKey())) {
				throw missingBytes(id);
			}
			return new PageImage(
					detail.file().contentType(),
					page.sizeBytes(),
					storage.open(page.storageKey(), 0, page.sizeBytes()));
		}
		catch (NoSuchFileException e) {
			throw missingBytes(id);
		}
		catch (IOException e) {
			throw storageFailure(e);
		}
	}

	/** A 404 unless the teacher has this page; its bytes are not opened. */
	public void requirePage(UUID teacherId, UUID id, int n) {
		page(get(teacherId, id), n);
	}

	private static ImportPage page(Detail detail, int n) {
		return detail.pages().stream()
				.filter(candidate -> candidate.n() == n)
				.findFirst()
				.orElseThrow(ApiException::notFound);
	}

	/** The IOException message can hold the storage path, so only its class name reaches the 500 log. */
	private static UncheckedIOException storageFailure(IOException e) {
		return new UncheckedIOException("import storage failed", new IOException(e.getClass().getSimpleName()));
	}

	public Limits limits(UUID teacherId) {
		ImportFileRepository.Usage usage = imports.usage(teacherId);
		return new Limits(
				List.of("image/jpeg", "image/png"),
				imageMaxBytes,
				quotaBytes,
				usage.bytes(),
				maxImports,
				usage.count(),
				retention.toDays());
	}

	public void delete(UUID teacherId, UUID id) {
		List<String> keys = transaction.execute(status -> {
			ImportFile file = imports.find(teacherId, id).orElseThrow(ApiException::notFound);
			List<String> stored = Stream.concat(
					Stream.of(file.storageKey()),
					imports.pages(id).stream().map(ImportPage::storageKey))
					.distinct()
					.toList();
			imports.delete(teacherId, id);
			return stored;
		});
		// After the commit: a failed byte delete is left for the orphan sweep.
		for (String key : keys) {
			try {
				storage.delete(key);
			}
			catch (IOException | RuntimeException e) {
				log.warn("Could not delete the bytes of deleted import {}: {}", id, e.getClass().getSimpleName());
			}
		}
	}

	private void requireRoom(UUID teacherId, long size) {
		ImportFileRepository.Usage usage = imports.usage(teacherId);
		if (usage.bytes() + size > quotaBytes || usage.count() >= maxImports) {
			throw ApiException.importQuotaExceeded(quotaBytes, maxImports);
		}
	}

	/** Width and height from the header only (no decode); anything the reader cannot read, or over the pixel cap, is an unknown type. */
	private int[] readDimensions(MultipartFile file) {
		try (InputStream in = file.getInputStream();
				ImageInputStream stream = new MemoryCacheImageInputStream(new BoundedInputStream(in, imageMaxBytes))) {
			var readers = ImageIO.getImageReaders(stream);
			if (!readers.hasNext()) {
				throw ApiException.unsupportedFileType();
			}
			ImageReader reader = readers.next();
			try {
				reader.setInput(stream, true, true);
				int width = reader.getWidth(0);
				int height = reader.getHeight(0);
				if (width < 1 || height < 1 || (long) width * height > maxPixels) {
					throw ApiException.unsupportedFileType();
				}
				return new int[] { width, height };
			}
			finally {
				reader.dispose();
			}
		}
		catch (IOException | RuntimeException e) {
			if (e instanceof ApiException api) {
				throw api;
			}
			throw ApiException.unsupportedFileType();
		}
	}

	/** Ends the stream after {@code limit} bytes, so the header read never caches more than the size limit. */
	private static final class BoundedInputStream extends FilterInputStream {

		private long remaining;

		BoundedInputStream(InputStream in, long limit) {
			super(in);
			this.remaining = limit;
		}

		@Override
		public int read() throws IOException {
			if (remaining <= 0) {
				return -1;
			}
			int b = super.read();
			if (b >= 0) {
				remaining--;
			}
			return b;
		}

		@Override
		public int read(byte[] buf, int off, int len) throws IOException {
			if (remaining <= 0) {
				return -1;
			}
			int n = super.read(buf, off, (int) Math.min(len, remaining));
			if (n > 0) {
				remaining -= n;
			}
			return n;
		}

		@Override
		public long skip(long n) throws IOException {
			long skipped = super.skip(Math.min(n, remaining));
			remaining -= skipped;
			return skipped;
		}

		@Override
		public boolean markSupported() {
			return false;
		}
	}

	private void deleteQuietly(String key) {
		try {
			storage.delete(key);
		}
		catch (IOException e) {
			log.warn("Could not delete import bytes after a failed upload: {}", e.getClass().getSimpleName());
		}
	}

	private static ApiException missingBytes(UUID id) {
		log.warn("The bytes of import {} are missing from the storage", id);
		return ApiException.notFound();
	}

	private static byte[] readHead(MultipartFile file) {
		try (InputStream in = file.getInputStream()) {
			return in.readNBytes(HEAD_BYTES);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static String newStorageKey() {
		String text = UUID.randomUUID().toString();
		return text.substring(0, 2) + "/" + text.substring(2, 4) + "/" + text;
	}
}
