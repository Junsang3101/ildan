package com.example.halfway.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "final_places")
public class ConfirmedMeeting {
	@Id
	@Column(name = "room_id")
	private Long groupId;

	@Column(name = "place_name", nullable = false, length = 200)
	private String name;

	@Column(name = "latitude", nullable = false)
	private double latitude;

	@Column(name = "longitude", nullable = false)
	private double longitude;

	@Column(name = "meeting_date")
	private LocalDate meetingDate;

	@Column(name = "selected_at", nullable = false)
	private LocalDateTime selectedAt = LocalDateTime.now();

	protected ConfirmedMeeting() {
	}

	public ConfirmedMeeting(Long groupId, String name, double latitude, double longitude, LocalDate meetingDate) {
		this.groupId = groupId;
		this.name = name;
		this.latitude = latitude;
		this.longitude = longitude;
		this.meetingDate = meetingDate;
	}

	public Long getGroupId() {
		return groupId;
	}

	public String getName() {
		return name;
	}

	public double getLatitude() {
		return latitude;
	}

	public double getLongitude() {
		return longitude;
	}

	public LocalDate getMeetingDate() {
		return meetingDate == null ? selectedAt.toLocalDate() : meetingDate;
	}
}
