package com.dms.auth.service;

import com.dms.auth.entity.UserAccount;
import com.dms.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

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

    public void ensureSeedUser(String username, String rawPassword) {
        if (userRepository.findByUsername(username).isPresent()) {
            return;
        }
        userRepository.save(new UserAccount(username, passwordEncoder.encode(rawPassword)));
    }
}
