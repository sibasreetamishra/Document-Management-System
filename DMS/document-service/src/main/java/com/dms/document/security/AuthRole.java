package com.dms.document.security;

public enum AuthRole {
    ADMIN,
    EDITOR,
    VIEWER;

    public boolean canUpload() {
        return this == ADMIN || this == EDITOR;
    }

    public boolean canViewAudit() {
        return this == ADMIN;
    }
}
