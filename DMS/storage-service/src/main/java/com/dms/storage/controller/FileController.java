package com.dms.storage.controller;

import com.dms.storage.service.StorageService;
import com.dms.storage.service.StoredFile;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/files")
public class FileController {

    @Autowired
    StorageService service;

    @PostMapping("/upload")
    public Map<String, String> upload(
            @RequestParam MultipartFile file,
            @RequestParam String customerNumber,
            @RequestParam String pnNumber,
            @RequestParam String documentName,
            @RequestParam String uploadedAt
    ) {
        return service.upload(file, customerNumber, pnNumber, documentName, uploadedAt);
    }

    @GetMapping("/content")
    public ResponseEntity<byte[]> content(@RequestParam String path, @RequestParam Long archiveOffset) {
        StoredFile storedFile = service.download(path, archiveOffset);

        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(storedFile.contentType());
        } catch (Exception ignored) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }

        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + storedFile.fileName() + "\"")
                .body(storedFile.content());
    }
}
