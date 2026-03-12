package com.dms.storage.service;

import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

public interface StorageService {
    Map<String, String> upload(MultipartFile file, String customerNumber, String pnNumber, String documentName, String uploadedAt);

    StoredFile download(String path, Long archiveOffset);
}
