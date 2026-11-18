package com.example.halfway.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "starting_locations")
public class StartingLocation {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "location_id")
	private Long id;

	@Column(name = "room_member_id", nullable = false, unique = true)
	private Long memberId;

	@Column(name = "place_name", nullable = false, length = 200)
	private String name;

	@Column(name = "latitude", nullable = false)
	private double latitude;

	@Column(name = "longitude", nullable = false)
	private double longitude;

	protected StartingLocation() {
	}

	public StartingLocation(Long memberId, String name, double latitude, double longitude) {
		this.memberId = memberId;
		this.name = name;
		this.latitude = latitude;
		this.longitude = longitude;
	}

	public Long getMemberId() {
		return memberId;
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

	public void update(String name, double latitude, double longitude) {
		this.name = name;
		this.latitude = latitude;
		this.longitude = longitude;
	}
}
