package com.example.halfway.config;

import com.example.halfway.service.GoogleAccountService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@Configuration
public class SecurityConfig {
	@Bean
	ClientRegistrationRepository clientRegistrationRepository(
		@Value("${app.google.client-id:}") String configuredClientId,
		@Value("${app.google.client-secret:}") String configuredClientSecret
	) {
		String clientId = configuredClientId.isBlank() ? "unconfigured-client-id" : configuredClientId;
		String clientSecret = configuredClientSecret.isBlank()
			? "unconfigured-client-secret"
			: configuredClientSecret;
		ClientRegistration googleRegistration = CommonOAuth2Provider.GOOGLE.getBuilder("google")
			.clientId(clientId)
			.clientSecret(clientSecret)
			.redirectUri("{baseUrl}/login/oauth2/code/{registrationId}")
			.scope("openid", "profile", "email")
			.build();
		return new InMemoryClientRegistrationRepository(googleRegistration);
	}

	@Bean
	SecurityFilterChain securityFilterChain(
		HttpSecurity http,
		GoogleAccountService googleAccountService,
		@Value("${app.frontend-url:http://localhost:8443}") String frontendUrl
	) throws Exception {
		http
			.cors(Customizer.withDefaults())
			.csrf(csrf -> csrf
				.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
				.csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
			.authorizeHttpRequests(authorize -> authorize.anyRequest().permitAll())
			.oauth2Login(oauth2 -> oauth2
				.successHandler((request, response, authentication) -> {
					OidcUser oidcUser = (OidcUser) authentication.getPrincipal();
					String email = oidcUser.getEmail();
					String displayName = oidcUser.getFullName();
					googleAccountService.findOrCreate(oidcUser.getSubject(), email, displayName);
					response.sendRedirect(frontendUrl);
				})
				.failureHandler((request, response, exception) ->
					response.sendRedirect(frontendUrl + "?login=failed")))
			.logout(logout -> logout
				.logoutUrl("/api/v1/auth/logout")
				.logoutSuccessHandler((request, response, authentication) ->
					response.setStatus(HttpStatus.NO_CONTENT.value())));
		return http.build();
	}
}
