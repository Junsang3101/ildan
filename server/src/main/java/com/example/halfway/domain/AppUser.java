package com.example.halfway.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "users", uniqueConstraints = {
	@UniqueConstraint(name = "uk_users_google_subject", columnNames = "google_subject"),
	@UniqueConstraint(name = "uk_users_guest_token_hash", columnNames = "guest_token_hash")
})
public class AppUser {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "user_id")
	private Long id;

	@Column(nullable = false, length = 50)
	private String nickname;

	@Column(name = "google_subject", length = 255)
	private String googleSubject;

	@Column(name = "email", length = 255)
	private String email;

	@Column(name = "guest_token_hash", length = 64)
	private String guestTokenHash;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	protected AppUser() {
	}

	public AppUser(String nickname) {
		this.nickname = nickname;
	}

	public AppUser(String nickname, String guestTokenHash) {
		this.nickname = nickname;
		this.guestTokenHash = guestTokenHash;
	}

	public AppUser(String nickname, String googleSubject, String email) {
		this.nickname = nickname;
		this.googleSubject = googleSubject;
		this.email = email;
	}

	public Long getId() {
		return id;
	}

	public String getNickname() {
		return nickname;
	}

	public String getGoogleSubject() {
		return googleSubject;
	}

	public String getEmail() {
		return email;
	}

	public String getGuestTokenHash() {
		return guestTokenHash;
	}

	public boolean isGoogleAccount() {
		return googleSubject != null;
	}
}
