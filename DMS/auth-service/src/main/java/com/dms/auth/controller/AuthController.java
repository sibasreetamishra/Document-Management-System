package com.dms.auth.controller;

import com.dms.auth.dto.LoginRequest;
import com.dms.auth.service.AuthService;
import com.dms.auth.service.JwtService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    JwtService jwtService;

    @Autowired
    AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<Map<String, String>> login(
            @RequestBody(required = false) LoginRequest request,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String password
    ) {
        String resolvedUsername = request != null && request.getUsername() != null ? request.getUsername() : username;
        String resolvedPassword = request != null && request.getPassword() != null ? request.getPassword() : password;

        if (!authService.authenticate(resolvedUsername, resolvedPassword)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid username or password"));
        }

        return authService.findByUsername(resolvedUsername)
                .map(user -> ResponseEntity.ok(Map.of(
                        "token", jwtService.generateToken(resolvedUsername, user.getRole()),
                        "username", user.getUsername(),
                        "role", user.getRole()
                )))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "User account not found")));
    }
}
