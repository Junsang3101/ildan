package com.example.halfway.service;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class LiveLocationRegistryTests {
	@Test
	void expiresLocationsAfterNinetySeconds() {
		MutableClock clock = new MutableClock(Instant.parse("2026-11-26T06:00:00Z"));
		LiveLocationRegistry registry = new LiveLocationRegistry(clock);
		registry.update(1L, 2L, 37.5, 127.0);

		clock.advance(Duration.ofSeconds(91));

		assertThat(registry.findByGroupId(1L)).isEmpty();
	}

	private static final class MutableClock extends Clock {
		private final AtomicReference<Instant> instant;

		private MutableClock(Instant initialInstant) {
			instant = new AtomicReference<>(initialInstant);
		}

		@Override
		public ZoneId getZone() {
			return ZoneId.of("UTC");
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return instant.get();
		}

		private void advance(Duration duration) {
			instant.updateAndGet(current -> current.plus(duration));
		}
	}
}
