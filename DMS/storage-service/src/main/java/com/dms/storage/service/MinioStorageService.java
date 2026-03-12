package com.dms.storage.service;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@Service
@Profile("minio")
public class MinioStorageService implements StorageService {

    @Override
    public Map<String, String> upload(MultipartFile file, String customerNumber, String pnNumber, String documentName, String uploadedAt) {
        throw new UnsupportedOperationException("Rolling archive storage is implemented for local profile only");
    }

    @Override
    public StoredFile download(String path, Long archiveOffset) {
        throw new UnsupportedOperationException("Rolling archive storage is implemented for local profile only");
    }
}
