package com.dms.document.security;

public record AuthenticatedUser(String username, AuthRole role) {
}
