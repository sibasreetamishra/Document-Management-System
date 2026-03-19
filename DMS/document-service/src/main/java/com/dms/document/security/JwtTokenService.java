package com.dms.document.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Locale;

@Service
public class JwtTokenService {

    @Value("${security.jwt.secret:my-super-secret-key-my-super-secret-key}")
    private String secret;

    public AuthenticatedUser parse(String token) {
        Claims claims = Jwts.parserBuilder()
                .setSigningKey(getKey())
                .build()
                .parseClaimsJws(token)
                .getBody();

        String username = claims.getSubject();
        String roleValue = claims.get("role", String.class);
        AuthRole role = AuthRole.valueOf((roleValue == null ? "VIEWER" : roleValue).toUpperCase(Locale.ROOT));
        return new AuthenticatedUser(username, role);
    }

    private Key getKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }
}
