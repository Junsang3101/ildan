package com.example.halfway.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.time.LocalDate;

@Entity
@Table(name = "rooms")
public class GroupRoom {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "room_id")
	private Long id;

	@Column(name = "room_name", nullable = false, length = 100)
	private String name;

	@Column(name = "invite_code", nullable = false, unique = true, length = 50)
	private String inviteCode;

	@Column(name = "host_user_id", nullable = false)
	private Long hostUserId;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	@Column(name = "last_activity_at")
	private LocalDateTime lastActivityAt = LocalDateTime.now();

	@Column(name = "meeting_date")
	private LocalDate meetingDate;

	public LocalDate getMeetingDate() { return meetingDate; }
	public void setMeetingDate(LocalDate date) { this.meetingDate = date; }

	protected GroupRoom() {
	}

	public GroupRoom(String name, String inviteCode, Long hostUserId) {
		this.name = name;
		this.inviteCode = inviteCode;
		this.hostUserId = hostUserId;
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public String getInviteCode() {
		return inviteCode;
	}

	public Long getHostUserId() {
		return hostUserId;
	}

	public LocalDateTime getLastActivityAt() {
		return lastActivityAt == null ? createdAt : lastActivityAt;
	}

	public void recordActivity() {
		lastActivityAt = LocalDateTime.now();
	}
}
