package com.dms.storage.service;

public record SecurePackage(byte[] payload, String checksum, String compressionType, String encryptionAlgorithm) {
}
