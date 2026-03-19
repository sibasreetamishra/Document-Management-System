package com.dms.document.service;

import com.dms.document.entity.AuditTrail;
import com.dms.document.repository.AuditTrailRepository;
import com.dms.document.security.AuthRole;
import com.dms.document.security.AuthenticatedUser;
import com.dms.document.security.AuthContextHolder;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AuditTrailService {

    private final AuditTrailRepository repository;

    public AuditTrailService(AuditTrailRepository repository) {
        this.repository = repository;
    }

    public void record(HttpServletRequest request, String action, String outcome, Long documentId, String customerNumber, String details) {
        AuthenticatedUser user = AuthContextHolder.get();
        String username = user != null ? user.username() : "anonymous";
        String roleName = user != null ? user.role().name() : AuthRole.VIEWER.name();
        persist(username, roleName, request, action, outcome, documentId, customerNumber, details);
    }

    public void record(String username, String roleName, HttpServletRequest request, String action, String outcome, String details) {
        persist(username, roleName, request, action, outcome, null, null, details);
    }

    public List<Map<String, Object>> list(int page, int size) {
        return repository.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")))
                .stream()
                .map(entry -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", entry.getId());
                    item.put("username", entry.getUsername());
                    item.put("role", entry.getRoleName());
                    item.put("action", entry.getAction());
                    item.put("outcome", entry.getOutcome());
                    item.put("method", entry.getMethod());
                    item.put("path", entry.getPath());
                    item.put("documentId", entry.getDocumentId() == null ? "" : entry.getDocumentId());
                    item.put("customerNumber", entry.getCustomerNumber() == null ? "" : entry.getCustomerNumber());
                    item.put("details", entry.getDetails() == null ? "" : entry.getDetails());
                    item.put("createdAt", entry.getCreatedAt());
                    return item;
                })
                .collect(Collectors.toList());
    }

    private void persist(String username, String roleName, HttpServletRequest request, String action, String outcome, Long documentId, String customerNumber, String details) {
        AuditTrail entry = new AuditTrail();
        entry.setUsername(blankToDefault(username, "anonymous"));
        entry.setRoleName(blankToDefault(roleName, AuthRole.VIEWER.name()));
        entry.setAction(action);
        entry.setOutcome(outcome);
        entry.setMethod(request.getMethod());
        entry.setPath(request.getRequestURI());
        entry.setDocumentId(documentId);
        entry.setCustomerNumber(customerNumber);
        entry.setDetails(details);
        repository.save(entry);
    }

    private String blankToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
