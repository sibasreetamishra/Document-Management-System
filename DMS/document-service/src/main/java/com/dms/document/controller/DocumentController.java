package com.dms.document.controller;

import com.dms.document.entity.Document;
import com.dms.document.service.DocumentService;
import com.dms.document.service.AuditTrailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import jakarta.servlet.http.HttpServletRequest;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/documents")
public class DocumentController {

    @Autowired
    DocumentService service;

    @Autowired
    AuditTrailService auditTrailService;

    @PostMapping("/upload")
    public Object upload(
            @RequestParam String name,
            @RequestParam String customerNumber,
            @RequestParam MultipartFile file,
            HttpServletRequest request
    ) {
        try {
            Document document = service.upload(name, customerNumber, file);
            auditTrailService.record(request, "UPLOAD_DOCUMENT", "SUCCESS", document.getId(), customerNumber, "Uploaded " + safe(file.getOriginalFilename()));
            return document;
        } catch (RuntimeException ex) {
            auditTrailService.record(request, "UPLOAD_DOCUMENT", "FAILED", null, customerNumber, ex.getMessage());
            throw ex;
        }
    }

    @GetMapping
    public List<Map<String, Object>> listDocuments(HttpServletRequest request) {
        try {
            List<Map<String, Object>> documents = service.listDocuments();
            auditTrailService.record(request, "LIST_DOCUMENTS", "SUCCESS", null, null, "Returned " + documents.size() + " documents");
            return documents;
        } catch (RuntimeException ex) {
            auditTrailService.record(request, "LIST_DOCUMENTS", "FAILED", null, null, ex.getMessage());
            throw ex;
        }
    }

    @GetMapping("/list")
    public List<Map<String, Object>> listDocumentsForUi(HttpServletRequest request) {
        return listDocuments(request);
    }

    @GetMapping("/content/{documentId}")
    public ResponseEntity<byte[]> contentByDocumentId(@PathVariable Long documentId, HttpServletRequest request) {
        try {
            ResponseEntity<byte[]> response = service.contentByDocumentId(documentId);
            auditTrailService.record(request, "VIEW_DOCUMENT", "SUCCESS", documentId, null, "Preview content loaded");
            return response;
        } catch (RuntimeException ex) {
            auditTrailService.record(request, "VIEW_DOCUMENT", "FAILED", documentId, null, ex.getMessage());
            throw ex;
        }
    }

    @GetMapping("/preview/tiff/{documentId}")
    public Map<String, Object> previewStoredTiff(
            @PathVariable Long documentId,
            @RequestParam(defaultValue = "10") int maxPages,
            HttpServletRequest request
    ) throws IOException {
        try {
            ResponseEntity<byte[]> response = service.contentByDocumentId(documentId);
            byte[] content = response.getBody() == null ? new byte[0] : response.getBody();
            Map<String, Object> preview = previewTiffBytes(content, maxPages);
            auditTrailService.record(request, "PREVIEW_TIFF", "SUCCESS", documentId, null, "Generated TIFF preview");
            return preview;
        } catch (RuntimeException ex) {
            auditTrailService.record(request, "PREVIEW_TIFF", "FAILED", documentId, null, ex.getMessage());
            throw ex;
        }
    }

    @PostMapping(value = "/preview/tiff", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> previewTiff(
            @RequestParam MultipartFile file,
            @RequestParam(defaultValue = "10") int maxPages,
            HttpServletRequest request
    ) throws IOException {
        try {
            Map<String, Object> preview = previewTiffBytes(file.getBytes(), maxPages);
            auditTrailService.record(request, "PREVIEW_TIFF", "SUCCESS", null, null, "Generated TIFF preview for local file");
            return preview;
        } catch (RuntimeException ex) {
            auditTrailService.record(request, "PREVIEW_TIFF", "FAILED", null, null, ex.getMessage());
            throw ex;
        }
    }

    @GetMapping("/audit")
    public List<Map<String, Object>> auditTrail(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            HttpServletRequest request
    ) {
        List<Map<String, Object>> entries = auditTrailService.list(page, Math.min(Math.max(size, 1), 200));
        auditTrailService.record(request, "VIEW_AUDIT", "SUCCESS", null, null, "Returned " + entries.size() + " audit entries");
        return entries;
    }

    private Map<String, Object> previewTiffBytes(byte[] tiffBytes, int maxPages) throws IOException {
        List<String> pages = new ArrayList<>();

        try (ImageInputStream imageInputStream = ImageIO.createImageInputStream(new ByteArrayInputStream(tiffBytes))) {
            if (imageInputStream == null) {
                return Map.of("pages", pages);
            }

            Iterator<ImageReader> readers = ImageIO.getImageReaders(imageInputStream);
            if (!readers.hasNext()) {
                return Map.of("pages", pages);
            }

            ImageReader reader = readers.next();
            try {
                reader.setInput(imageInputStream, true, true);
                int totalPages;
                try {
                    totalPages = reader.getNumImages(true);
                } catch (Exception ignored) {
                    totalPages = 1;
                }

                int pageLimit = Math.max(1, Math.min(maxPages, totalPages));
                for (int i = 0; i < pageLimit; i++) {
                    BufferedImage image;
                    try {
                        image = reader.read(i);
                    } catch (Exception ex) {
                        continue;
                    }

                    if (image == null) {
                        continue;
                    }

                    try (ByteArrayOutputStream outputStream = new ByteArrayOutputStream()) {
                        ImageIO.write(image, "png", outputStream);
                        String base64 = Base64.getEncoder().encodeToString(outputStream.toByteArray());
                        pages.add("data:image/png;base64," + base64);
                    }
                }
            } finally {
                reader.dispose();
            }
        }

        return Map.of("pages", pages);
    }

    private String safe(String value) {
        return value == null ? "document" : value;
    }
}
