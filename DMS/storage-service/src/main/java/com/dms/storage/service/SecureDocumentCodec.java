package com.dms.storage.service;

import com.dms.storage.util.ChecksumUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Objects;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

@Service
public class SecureDocumentCodec {

    private static final int MAGIC = 0x444d5331;
    private static final int GCM_TAG_BITS = 128;
    private static final int IV_SIZE = 12;
    private static final String COMPRESSION = "GZIP";
    private static final String ENCRYPTION = "AES/GCM/NoPadding";

    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${storage.security.secret:local-dev-only-secret-change-me}")
    private String secret;

    public SecurePackage pack(MultipartFile file, String customerNumber, String documentName, String uploadedAt) {
        try {
            byte[] originalBytes = file.getBytes();
            byte[] compressedBytes = gzip(originalBytes);
            byte[] plainPayload = buildPayload(
                    emptyToDefault(file.getOriginalFilename(), "document"),
                    resolveContentType(file),
                    emptyToDefault(customerNumber, "UNKNOWN_CUSTOMER"),
                    emptyToDefault(documentName, "document"),
                    emptyToDefault(uploadedAt, ""),
                    compressedBytes
            );
            byte[] encryptedPayload = encrypt(plainPayload);
            return new SecurePackage(encryptedPayload, ChecksumUtil.sha256(originalBytes), COMPRESSION, ENCRYPTION);
        } catch (Exception e) {
            throw new RuntimeException("Failed to secure uploaded document", e);
        }
    }

    public StoredFile unpack(byte[] packageBytes) {
        try {
            byte[] decryptedPayload = decrypt(packageBytes);
            try (DataInputStream input = new DataInputStream(new ByteArrayInputStream(decryptedPayload))) {
                String originalFileName = emptyToDefault(input.readUTF(), "document");
                String contentType = emptyToDefault(input.readUTF(), "application/octet-stream");
                input.readUTF();
                input.readUTF();
                input.readUTF();
                String compressionType = input.readUTF();
                int compressedLength = input.readInt();
                byte[] compressedBytes = input.readNBytes(compressedLength);

                byte[] content = Objects.equals(compressionType, COMPRESSION)
                        ? gunzip(compressedBytes)
                        : compressedBytes;

                return new StoredFile(content, contentType, originalFileName);
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to read secured document package", e);
        }
    }

    private byte[] buildPayload(
            String originalFileName,
            String contentType,
            String customerNumber,
            String documentName,
            String uploadedAt,
            byte[] compressedBytes
    ) throws IOException {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
             DataOutputStream data = new DataOutputStream(out)) {
            data.writeUTF(originalFileName);
            data.writeUTF(contentType);
            data.writeUTF(customerNumber);
            data.writeUTF(documentName);
            data.writeUTF(uploadedAt);
            data.writeUTF(COMPRESSION);
            data.writeInt(compressedBytes.length);
            data.write(compressedBytes);
            data.flush();
            return out.toByteArray();
        }
    }

    private byte[] encrypt(byte[] plainPayload) throws Exception {
        byte[] iv = new byte[IV_SIZE];
        secureRandom.nextBytes(iv);

        Cipher cipher = Cipher.getInstance(ENCRYPTION);
        cipher.init(Cipher.ENCRYPT_MODE, buildSecretKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
        byte[] encrypted = cipher.doFinal(plainPayload);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
             DataOutputStream data = new DataOutputStream(out)) {
            data.writeInt(MAGIC);
            data.writeInt(iv.length);
            data.write(iv);
            data.writeInt(encrypted.length);
            data.write(encrypted);
            data.flush();
            return out.toByteArray();
        }
    }

    private byte[] decrypt(byte[] packageBytes) throws Exception {
        try (DataInputStream input = new DataInputStream(new ByteArrayInputStream(packageBytes))) {
            int magic = input.readInt();
            if (magic != MAGIC) {
                throw new IllegalArgumentException("Unsupported secured document format");
            }

            int ivLength = input.readInt();
            byte[] iv = input.readNBytes(ivLength);
            int encryptedLength = input.readInt();
            byte[] encrypted = input.readNBytes(encryptedLength);

            Cipher cipher = Cipher.getInstance(ENCRYPTION);
            cipher.init(Cipher.DECRYPT_MODE, buildSecretKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            return cipher.doFinal(encrypted);
        }
    }

    private SecretKeySpec buildSecretKey() throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] key = digest.digest(emptyToDefault(secret, "local-dev-only-secret-change-me").getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(key, "AES");
    }

    private byte[] gzip(byte[] input) throws IOException {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
             GZIPOutputStream gzip = new GZIPOutputStream(out)) {
            gzip.write(input);
            gzip.finish();
            return out.toByteArray();
        }
    }

    private byte[] gunzip(byte[] input) throws IOException {
        try (ByteArrayInputStream in = new ByteArrayInputStream(input);
             GZIPInputStream gzip = new GZIPInputStream(in);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            gzip.transferTo(out);
            return out.toByteArray();
        }
    }

    private String resolveContentType(MultipartFile file) {
        return emptyToDefault(file.getContentType(), "application/octet-stream");
    }

    private String emptyToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
