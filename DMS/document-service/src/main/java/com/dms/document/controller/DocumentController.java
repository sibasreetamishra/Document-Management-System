package com.dms.document.controller;

import com.dms.document.service.DocumentService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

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

    @PostMapping("/upload")
    public Object upload(
            @RequestParam String name,
            @RequestParam String customerNumber,
            @RequestParam MultipartFile file
    ) {
        return service.upload(name, customerNumber, file);
    }

    @GetMapping
    public List<Map<String, Object>> listDocuments() {
        return service.listDocuments();
    }

    @GetMapping("/list")
    public List<Map<String, Object>> listDocumentsForUi() {
        return service.listDocuments();
    }

    @GetMapping("/content/{documentId}")
    public ResponseEntity<byte[]> contentByDocumentId(@PathVariable Long documentId) {
        return service.contentByDocumentId(documentId);
    }

    @GetMapping("/preview/tiff/{documentId}")
    public Map<String, Object> previewStoredTiff(
            @PathVariable Long documentId,
            @RequestParam(defaultValue = "10") int maxPages
    ) throws IOException {
        ResponseEntity<byte[]> response = service.contentByDocumentId(documentId);
        byte[] content = response.getBody() == null ? new byte[0] : response.getBody();
        return previewTiffBytes(content, maxPages);
    }

    @PostMapping(value = "/preview/tiff", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> previewTiff(
            @RequestParam MultipartFile file,
            @RequestParam(defaultValue = "10") int maxPages
    ) throws IOException {
        return previewTiffBytes(file.getBytes(), maxPages);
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
}
