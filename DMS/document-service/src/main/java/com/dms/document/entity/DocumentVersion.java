package com.dms.document.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;

@Entity
public class DocumentVersion {

    @Id
    @GeneratedValue
    private Long id;

    private int version;

    @Column(length = 1024)
    private String filePath;

    private Long archiveOffset;
    private Integer archiveLength;
    private String pnNumber;
    private String originalFileName;
    private String mimeType;
    private String checksum;
    private String compressionType;
    private String encryptionAlgorithm;

    @ManyToOne
    @JsonIgnore
    private Document document;

    public Long getId() {
        return id;
    }

    public int getVersion() {
        return version;
    }

    public void setVersion(int version) {
        this.version = version;
    }

    public String getFilePath() {
        return filePath;
    }

    public void setFilePath(String filePath) {
        this.filePath = filePath;
    }

    public Long getArchiveOffset() {
        return archiveOffset;
    }

    public void setArchiveOffset(Long archiveOffset) {
        this.archiveOffset = archiveOffset;
    }

    public Integer getArchiveLength() {
        return archiveLength;
    }

    public void setArchiveLength(Integer archiveLength) {
        this.archiveLength = archiveLength;
    }

    public String getPnNumber() {
        return pnNumber;
    }

    public void setPnNumber(String pnNumber) {
        this.pnNumber = pnNumber;
    }

    public String getOriginalFileName() {
        return originalFileName;
    }

    public void setOriginalFileName(String originalFileName) {
        this.originalFileName = originalFileName;
    }

    public String getMimeType() {
        return mimeType;
    }

    public void setMimeType(String mimeType) {
        this.mimeType = mimeType;
    }

    public String getChecksum() {
        return checksum;
    }

    public void setChecksum(String checksum) {
        this.checksum = checksum;
    }

    public String getCompressionType() {
        return compressionType;
    }

    public void setCompressionType(String compressionType) {
        this.compressionType = compressionType;
    }

    public String getEncryptionAlgorithm() {
        return encryptionAlgorithm;
    }

    public void setEncryptionAlgorithm(String encryptionAlgorithm) {
        this.encryptionAlgorithm = encryptionAlgorithm;
    }

    public Document getDocument() {
        return document;
    }

    public void setDocument(Document document) {
        this.document = document;
    }
}
