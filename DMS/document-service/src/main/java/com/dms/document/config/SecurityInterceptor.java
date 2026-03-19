package com.dms.document.config;

import com.dms.document.security.AuthContextHolder;
import com.dms.document.security.AuthRole;
import com.dms.document.security.AuthenticatedUser;
import com.dms.document.security.JwtTokenService;
import com.dms.document.service.AuditTrailService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class SecurityInterceptor implements HandlerInterceptor {

    private final JwtTokenService jwtTokenService;
    private final AuditTrailService auditTrailService;

    public SecurityInterceptor(JwtTokenService jwtTokenService, AuditTrailService auditTrailService) {
        this.jwtTokenService = jwtTokenService;
        this.auditTrailService = auditTrailService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            auditTrailService.record("anonymous", AuthRole.VIEWER.name(), request, "AUTHENTICATE", "DENIED", "Missing bearer token");
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "Authentication required");
            return false;
        }

        try {
            AuthenticatedUser user = jwtTokenService.parse(header.substring(7));
            AuthContextHolder.set(user);

            if (!isAuthorized(user.role(), request)) {
                auditTrailService.record(user.username(), user.role().name(), request, resolveAction(request), "DENIED", "Insufficient role");
                writeError(response, HttpServletResponse.SC_FORBIDDEN, "Insufficient role for this operation");
                AuthContextHolder.clear();
                return false;
            }

            return true;
        } catch (Exception ex) {
            auditTrailService.record("anonymous", AuthRole.VIEWER.name(), request, "AUTHENTICATE", "DENIED", "Invalid token");
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid token");
            return false;
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        AuthContextHolder.clear();
    }

    private boolean isAuthorized(AuthRole role, HttpServletRequest request) {
        String path = request.getRequestURI();
        String method = request.getMethod();

        if (path.endsWith("/audit")) {
            return role.canViewAudit();
        }

        return !"POST".equalsIgnoreCase(method) || role.canUpload();
    }

    private String resolveAction(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (path.endsWith("/upload")) {
            return "UPLOAD_DOCUMENT";
        }
        if (path.endsWith("/audit")) {
            return "VIEW_AUDIT";
        }
        if (path.contains("/content/")) {
            return "VIEW_DOCUMENT";
        }
        if (path.contains("/preview/tiff")) {
            return "PREVIEW_TIFF";
        }
        return "LIST_DOCUMENTS";
    }

    private void writeError(HttpServletResponse response, int status, String message) throws Exception {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"error\":\"" + message + "\"}");
    }
}
