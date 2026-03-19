package com.dms.auth.service;

import com.dms.auth.entity.UserAccount;
import com.dms.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Optional;

@Service
public class AuthService {

    @Autowired
    private UserRepository userRepository;

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public boolean authenticate(String username, String rawPassword) {
        if (username == null || rawPassword == null) {
            return false;
        }

        return userRepository.findByUsername(username)
                .map(UserAccount::getPasswordHash)
                .map(hash -> passwordEncoder.matches(rawPassword, hash))
                .orElse(false);
    }

    public Optional<UserAccount> findByUsername(String username) {
        if (username == null || username.isBlank()) {
            return Optional.empty();
        }

        return userRepository.findByUsername(username.trim());
    }

    public void ensureSeedUser(String username, String rawPassword, String role) {
        if (username == null || username.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            return;
        }

        String normalizedRole = normalizeRole(role);
        Optional<UserAccount> existingUser = userRepository.findByUsername(username);
        if (existingUser.isPresent()) {
            UserAccount user = existingUser.get();
            boolean changed = false;

            if (user.getRole() == null || !user.getRole().equals(normalizedRole)) {
                user.setRole(normalizedRole);
                changed = true;
            }

            if (changed) {
                userRepository.save(user);
            }
            return;
        }

        userRepository.save(new UserAccount(username, passwordEncoder.encode(rawPassword), normalizedRole));
    }

    private String normalizeRole(String role) {
        String value = role == null || role.isBlank() ? "VIEWER" : role.trim();
        return value.toUpperCase(Locale.ROOT);
    }
}
