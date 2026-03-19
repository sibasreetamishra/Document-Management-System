package com.dms.auth.config;

import com.dms.auth.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AuthSeedConfig {

    @Bean
    CommandLineRunner seedDefaultUser(
            AuthService authService,
            @Value("${auth.seed.admin.username}") String adminUsername,
            @Value("${auth.seed.admin.password}") String adminPassword,
            @Value("${auth.seed.admin.role}") String adminRole,
            @Value("${auth.seed.editor.username}") String editorUsername,
            @Value("${auth.seed.editor.password}") String editorPassword,
            @Value("${auth.seed.editor.role}") String editorRole,
            @Value("${auth.seed.viewer.username}") String viewerUsername,
            @Value("${auth.seed.viewer.password}") String viewerPassword,
            @Value("${auth.seed.viewer.role}") String viewerRole
    ) {
        return args -> {
            authService.ensureSeedUser(adminUsername, adminPassword, adminRole);
            authService.ensureSeedUser(editorUsername, editorPassword, editorRole);
            authService.ensureSeedUser(viewerUsername, viewerPassword, viewerRole);
        };
    }
}
