package com.example.halfway.api;

import com.example.halfway.api.ApiDtos.AuthUserResponse;
import com.example.halfway.api.ApiDtos.CsrfTokenResponse;
import com.example.halfway.api.ApiDtos.GoogleLoginConfigResponse;
import com.example.halfway.domain.AppUser;
import com.example.halfway.service.GoogleAccountService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
	private final GoogleAccountService googleAccountService;
	private final boolean googleLoginEnabled;

	public AuthController(
		GoogleAccountService googleAccountService,
		@Value("${app.google.client-id:}") String googleClientId,
		@Value("${app.google.client-secret:}") String googleClientSecret
	) {
		this.googleAccountService = googleAccountService;
		this.googleLoginEnabled = googleClientId != null && !googleClientId.isBlank()
			&& !googleClientId.equals("unconfigured-client-id")
			&& googleClientSecret != null && !googleClientSecret.isBlank()
			&& !googleClientSecret.equals("unconfigured-client-secret");
	}

	@GetMapping("/config")
	public GoogleLoginConfigResponse config() {
		return new GoogleLoginConfigResponse(googleLoginEnabled);
	}

	@GetMapping("/csrf")
	public CsrfTokenResponse csrf(CsrfToken csrfToken) {
		return new CsrfTokenResponse(csrfToken.getToken());
	}

	@GetMapping("/me")
	public ResponseEntity<AuthUserResponse> currentUser() {
		return googleAccountService.currentUser()
			.map(AuthController::toResponse)
			.map(ResponseEntity::ok)
			.orElseGet(() -> ResponseEntity.noContent().build());
	}

	private static AuthUserResponse toResponse(AppUser user) {
		return new AuthUserResponse(user.getId(), user.getNickname(), user.getEmail());
	}
}
