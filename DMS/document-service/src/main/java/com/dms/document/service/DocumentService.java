package com.dms.document.service;

import com.dms.document.entity.Document;
import com.dms.document.entity.DocumentVersion;
import com.dms.document.repository.DocumentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class DocumentService {

    @Autowired
    DocumentRepository repo;

    @Value("${services.storage.base-url}")
    private String storageBaseUrl;

    private final RestTemplate rest = new RestTemplate();

    public Document upload(String name, String customerNumber, MultipartFile file) {
        Document doc = new Document();
        doc.setName(name);
        doc.setCustomerNumber(customerNumber);
        doc = repo.save(doc);

        try {
            String imNumber = formatIm(doc.getId());
            LocalDateTime uploadedAt = doc.getCreatedAt();
            Map<String, Object> storageResult = uploadToStorage(
                    storageBaseUrl + "/files/upload",
                    customerNumber,
                    imNumber,
                    name,
                    uploadedAt == null ? "" : uploadedAt.toString(),
                    file
            );

            DocumentVersion version = new DocumentVersion();
            version.setVersion(1);
            version.setPnNumber(imNumber);
            version.setFilePath(asString(storageResult.get("storagePath")));
            version.setArchiveOffset(asLong(storageResult.get("archiveOffset")));
            version.setArchiveLength(asInteger(storageResult.get("archiveLength")));
            version.setOriginalFileName(emptyToDefault(file.getOriginalFilename(), imNumber));
            version.setMimeType(emptyToDefault(file.getContentType(), MediaType.APPLICATION_OCTET_STREAM_VALUE));
            version.setChecksum(asString(storageResult.get("checksum")));
            version.setCompressionType(asString(storageResult.get("compressionType")));
            version.setEncryptionAlgorithm(asString(storageResult.get("encryptionAlgorithm")));
            version.setDocument(doc);
            doc.setVersions(new ArrayList<>(List.of(version)));

            return repo.save(doc);
        } catch (RuntimeException ex) {
            repo.deleteById(doc.getId());
            throw ex;
        }
    }

    public List<Map<String, Object>> listDocuments() {
        List<Document> documents = repo.findAll();
        documents.sort(Comparator.comparing(Document::getCreatedAt).reversed());

        List<Map<String, Object>> result = new ArrayList<>();
        for (Document doc : documents) {
            DocumentVersion version = latestVersion(doc);
            if (version == null) {
                continue;
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("documentId", doc.getId());
            item.put("customerNumber", doc.getCustomerNumber());
            item.put("documentName", doc.getName());
            item.put("uploadedAt", doc.getCreatedAt());
            item.put("uploadDate", doc.getCreatedAt() == null ? "Unknown" : doc.getCreatedAt().toLocalDate().toString());
            item.put("fileName", emptyToDefault(version.getOriginalFileName(), version.getPnNumber()));
            item.put("originalFileName", emptyToDefault(version.getOriginalFileName(), version.getPnNumber()));
            item.put("pnNumber", version.getPnNumber());
            item.put("mimeType", version.getMimeType());
            item.put("compressionType", version.getCompressionType());
            item.put("encryptionAlgorithm", version.getEncryptionAlgorithm());
            result.add(item);
        }

        return result;
    }

    public ResponseEntity<byte[]> contentByDocumentId(Long documentId) {
        Document doc = repo.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Document not found: " + documentId));
        DocumentVersion version = latestVersion(doc);
        if (version == null) {
            throw new RuntimeException("No document version available for document: " + documentId);
        }
        return content(version.getFilePath(), version.getArchiveOffset());
    }

    public ResponseEntity<byte[]> content(String path, Long archiveOffset) {
        URI uri = UriComponentsBuilder
                .fromHttpUrl(storageBaseUrl + "/files/content")
                .queryParam("path", path)
                .queryParam("archiveOffset", archiveOffset)
                .build()
                .encode()
                .toUri();

        ResponseEntity<byte[]> response = rest.exchange(uri, HttpMethod.GET, HttpEntity.EMPTY, byte[].class);
        HttpHeaders headers = new HttpHeaders();
        MediaType contentType = response.getHeaders().getContentType();
        headers.setContentType(contentType == null ? MediaType.APPLICATION_OCTET_STREAM : contentType);

        String disposition = response.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION);
        if (disposition != null) {
            headers.set(HttpHeaders.CONTENT_DISPOSITION, disposition);
        }

        byte[] body = response.getBody() == null ? new byte[0] : response.getBody();
        return new ResponseEntity<>(body, headers, response.getStatusCode());
    }

    private Map<String, Object> uploadToStorage(
            String storageUrl,
            String customerNumber,
            String imNumber,
            String documentName,
            String uploadedAt,
            MultipartFile file
    ) {
        try {
            ByteArrayResource fileResource = new ByteArrayResource(file.getBytes()) {
                @Override
                public String getFilename() {
                    return file.getOriginalFilename();
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", fileResource);
            body.add("customerNumber", customerNumber);
            body.add("pnNumber", imNumber);
            body.add("documentName", documentName);
            body.add("uploadedAt", uploadedAt);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);

            HttpEntity<MultiValueMap<String, Object>> request = new HttpEntity<>(body, headers);
            Map<String, Object> response = rest.postForObject(storageUrl, request, Map.class);
            return response == null ? Map.of() : response;
        } catch (IOException e) {
            throw new RuntimeException("Failed to prepare file for storage upload", e);
        }
    }

    private DocumentVersion latestVersion(Document doc) {
        if (doc.getVersions() == null || doc.getVersions().isEmpty()) {
            return null;
        }

        return doc.getVersions().stream()
                .max(Comparator.comparingInt(DocumentVersion::getVersion))
                .orElse(null);
    }

    private String formatIm(Long documentId) {
        long id = documentId == null ? 0L : documentId;
        return String.format("IM%010d", id);
    }

    private String asString(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private Long asLong(Object value) {
        if (value == null) {
            return null;
        }
        return Long.parseLong(String.valueOf(value));
    }

    private Integer asInteger(Object value) {
        if (value == null) {
            return null;
        }
        return Integer.parseInt(String.valueOf(value));
    }

    private String emptyToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
