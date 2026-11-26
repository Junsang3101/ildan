package com.example.halfway.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
public class LiveLocationRegistry {
	private static final Duration LOCATION_TTL = Duration.ofSeconds(90);

	private final ConcurrentMap<LocationKey, SharedLocation> locations = new ConcurrentHashMap<>();
	private final Clock clock;

	public LiveLocationRegistry() {
		this(Clock.systemUTC());
	}

	LiveLocationRegistry(Clock clock) {
		this.clock = clock;
	}

	public void update(Long groupId, Long userId, double latitude, double longitude) {
		removeExpired();
		locations.put(new LocationKey(groupId, userId),
			new SharedLocation(userId, latitude, longitude, clock.instant()));
	}

	public void remove(Long groupId, Long userId) {
		locations.remove(new LocationKey(groupId, userId));
	}

	public void removeByGroupId(Long groupId) {
		locations.keySet().removeIf(key -> key.groupId().equals(groupId));
	}

	public List<SharedLocation> findByGroupId(Long groupId) {
		removeExpired();
		return locations.entrySet().stream()
			.filter(entry -> entry.getKey().groupId().equals(groupId))
			.map(java.util.Map.Entry::getValue)
			.sorted(Comparator.comparing(SharedLocation::userId))
			.toList();
	}

	private void removeExpired() {
		Instant expiryTime = clock.instant().minus(LOCATION_TTL);
		locations.entrySet().removeIf(entry -> !entry.getValue().updatedAt().isAfter(expiryTime));
	}

	@Scheduled(fixedDelay = 30_000)
	public void expireLocations() {
		removeExpired();
	}

	private record LocationKey(Long groupId, Long userId) {
	}

	public record SharedLocation(Long userId, double latitude, double longitude, Instant updatedAt) {
	}
}
