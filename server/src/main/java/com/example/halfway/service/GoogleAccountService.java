package com.example.halfway.service;

import com.example.halfway.domain.AppUser;
import com.example.halfway.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
public class GoogleAccountService {
	private final UserRepository userRepository;

	public GoogleAccountService(UserRepository userRepository) {
		this.userRepository = userRepository;
	}

	@Transactional
	public AppUser findOrCreate(String subject, String email, String displayName) {
		if (subject == null || subject.isBlank()) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, "Google 계정 식별자를 확인할 수 없습니다.");
		}
		return userRepository.findByGoogleSubject(subject)
			.orElseGet(() -> userRepository.saveAndFlush(new AppUser(
				nickname(displayName, email),
				subject,
				email
			)));
	}

	@Transactional(readOnly = true)
	public Optional<AppUser> currentUser() {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication == null || !authentication.isAuthenticated()
			|| authentication instanceof AnonymousAuthenticationToken) {
			return Optional.empty();
		}
		if (!(authentication instanceof OAuth2AuthenticationToken)
			|| !(authentication.getPrincipal() instanceof OidcUser oidcUser)) {
			return Optional.empty();
		}
		return Optional.of(userRepository.findByGoogleSubject(oidcUser.getSubject())
			.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "로그인 계정을 찾을 수 없습니다.")));
	}

	@Transactional(readOnly = true)
	public Long resolveUserId(Long guestUserId) {
		Optional<AppUser> authenticatedUser = currentUser();
		if (authenticatedUser.isPresent()) {
			return authenticatedUser.get().getId();
		}
		if (guestUserId == null) {
			return null;
		}
		if (userRepository.findById(guestUserId).map(AppUser::isGoogleAccount).orElse(false)) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, "Google 로그인 후 이용해 주세요.");
		}
		return guestUserId;
	}

	@Transactional(readOnly = true)
	public Long requireUserId(Long guestUserId) {
		Long userId = resolveUserId(guestUserId);
		if (userId == null) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, "사용자 정보를 확인할 수 없습니다.");
		}
		return userId;
	}

	@Transactional(readOnly = true)
	public AppUser requireGoogleUser() {
		return currentUser()
			.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "GPS 공유는 Google 로그인 후 이용할 수 있습니다."));
	}

	private static String nickname(String displayName, String email) {
		String value = displayName == null || displayName.isBlank()
			? email == null || email.isBlank() ? "Google 사용자" : email
			: displayName.trim();
		return value.length() <= 50 ? value : value.substring(0, 50);
	}
}
