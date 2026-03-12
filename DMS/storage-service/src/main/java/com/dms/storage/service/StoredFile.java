package com.dms.storage.service;

public record StoredFile(byte[] content, String contentType, String fileName) {
}
