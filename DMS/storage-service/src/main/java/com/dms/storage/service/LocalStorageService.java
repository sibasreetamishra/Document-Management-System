package com.dms.storage.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

@Service
@Profile("local")
public class LocalStorageService implements StorageService {

    private static final int ARCHIVE_ENTRY_MAGIC = 0x494d4531;

    @Value("${storage.local.path:uploads}")
    private String localStoragePath;

    @Value("${storage.archive.max-size-bytes:104857600}")
    private long maxArchiveSizeBytes;

    private final SecureDocumentCodec codec;

    public LocalStorageService(SecureDocumentCodec codec) {
        this.codec = codec;
    }

    @Override
    public Map<String, String> upload(MultipartFile file, String customerNumber, String pnNumber, String documentName, String uploadedAt) {
        try {
            Path root = Paths.get(localStoragePath).toAbsolutePath().normalize();
            Files.createDirectories(root);

            SecurePackage securePackage = codec.pack(file, customerNumber, documentName, uploadedAt);
            byte[] payload = securePackage.payload();
            long entrySize = Integer.BYTES + Integer.BYTES + payload.length;

            Path archiveFile = resolveArchiveFile(root, entrySize);
            long archiveOffset = appendEntry(archiveFile, payload);

            Map<String, String> result = new LinkedHashMap<>();
            result.put("storagePath", archiveFile.getFileName().toString());
            result.put("archiveOffset", String.valueOf(archiveOffset));
            result.put("archiveLength", String.valueOf(entrySize));
            result.put("checksum", securePackage.checksum());
            result.put("compressionType", securePackage.compressionType());
            result.put("encryptionAlgorithm", securePackage.encryptionAlgorithm());
            return result;
        } catch (Exception e) {
            throw new RuntimeException("Failed to append document into archive", e);
        }
    }

    @Override
    public StoredFile download(String path, Long archiveOffset) {
        try {
            Path root = Paths.get(localStoragePath).toAbsolutePath().normalize();
            Path resolved = root.resolve(path).normalize();
            if (!resolved.startsWith(root)) {
                throw new RuntimeException("Invalid archive path");
            }

            long offset = archiveOffset == null ? 0L : archiveOffset;
            try (RandomAccessFile raf = new RandomAccessFile(resolved.toFile(), "r")) {
                raf.seek(offset);
                int magic = raf.readInt();
                if (magic != ARCHIVE_ENTRY_MAGIC) {
                    throw new RuntimeException("Invalid archive entry");
                }

                int payloadLength = raf.readInt();
                byte[] payload = new byte[payloadLength];
                raf.readFully(payload);
                return codec.unpack(payload);
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to read archived document", e);
        }
    }

    private Path resolveArchiveFile(Path root, long incomingEntrySize) throws Exception {
        Optional<Path> latestArchive = findLatestArchive(root);
        if (latestArchive.isPresent()) {
            long currentSize = Files.size(latestArchive.get());
            if (currentSize + incomingEntrySize <= maxArchiveSizeBytes) {
                return latestArchive.get();
            }
            return root.resolve(nextArchiveName(latestArchive.get().getFileName().toString()));
        }

        return root.resolve(formatArchiveName(1));
    }

    private Optional<Path> findLatestArchive(Path root) throws Exception {
        try (Stream<Path> stream = Files.list(root)) {
            return stream
                    .filter(Files::isRegularFile)
                    .filter(path -> path.getFileName().toString().matches("IM\\d{7}\\.dms"))
                    .max(Comparator.comparingInt(path -> extractArchiveIndex(path.getFileName().toString())));
        }
    }

    private long appendEntry(Path archiveFile, byte[] payload) throws Exception {
        Files.createDirectories(archiveFile.getParent());
        try (RandomAccessFile raf = new RandomAccessFile(archiveFile.toFile(), "rw")) {
            long offset = raf.length();
            raf.seek(offset);
            raf.writeInt(ARCHIVE_ENTRY_MAGIC);
            raf.writeInt(payload.length);
            raf.write(payload);
            return offset;
        }
    }

    private String nextArchiveName(String currentFileName) {
        int currentIndex = extractArchiveIndex(currentFileName);
        return formatArchiveName(currentIndex + 1);
    }

    private int extractArchiveIndex(String fileName) {
        String numeric = fileName.replace("IM", "").replace(".dms", "");
        return Integer.parseInt(numeric);
    }

    private String formatArchiveName(int index) {
        return String.format("IM%07d.dms", index);
    }
}
