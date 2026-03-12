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
            @Value("${auth.seed.username}") String username,
            @Value("${auth.seed.password}") String password
    ) {
        return args -> authService.ensureSeedUser(username, password);
    }
}
