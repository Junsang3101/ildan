package com.example.halfway.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Arrays;
import java.util.List;

@Configuration
public class WebConfig implements WebMvcConfigurer {
	private final List<String> allowedOrigins;

	public WebConfig(
		@Value("${app.cors.allowed-origins:http://localhost:8443,http://127.0.0.1:8443,http://localhost:5173,http://127.0.0.1:5173}") String allowedOrigins
	) {
		this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
			.map(String::trim)
			.filter(origin -> !origin.isEmpty())
			.toList();
	}

	@Override
	public void addCorsMappings(CorsRegistry registry) {
		registry.addMapping("/api/**")
			.allowedOrigins(allowedOrigins.toArray(String[]::new))
			.allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
			.allowedHeaders("Content-Type", "X-Guest-Token", "X-XSRF-TOKEN")
			.allowCredentials(true);
	}
}
