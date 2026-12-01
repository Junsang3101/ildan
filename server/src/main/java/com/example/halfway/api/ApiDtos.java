package com.example.halfway.api;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public final class ApiDtos {
	private ApiDtos() {
	}

	public record CreateGroupRequest(
		@NotBlank @Size(max = 100) String name,
		@NotBlank @Size(max = 50) String nickname,
		LocalDate date
	) {
		public CreateGroupRequest(String name, String nickname) { this(name, nickname, null); }
	}

	public record JoinGroupRequest(
		@NotBlank @Size(max = 50) String inviteCode,
		@NotBlank @Size(max = 50) String nickname,
		String startPlaceId,
		@Size(max = 200) String startName,
		Double startLatitude,
		Double startLongitude
	) {
		public JoinGroupRequest(String inviteCode, String nickname, String startPlaceId) {
			this(inviteCode, nickname, startPlaceId, null, null, null);
		}
	}

	public record SetStartLocationRequest(
		String placeId,
		@Size(max = 200) String name,
		Double latitude,
		Double longitude
	) {
	}

	public record SetSharedLocationRequest(
		@NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
		@NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude
	) {
	}

	public record SharedLocationResponse(
		Long userId,
		String memberName,
		double latitude,
		double longitude
	) {
	}

	public record AuthUserResponse(Long id, String nickname, String email) {
	}

	public record GoogleLoginConfigResponse(boolean enabled) {
	}

	public record CsrfTokenResponse(String token) {
	}

	public record ConfirmMeetingRequest(
		String placeId,
		@Size(max = 200) String name,
		Double latitude,
		Double longitude,
		LocalDate date
	) {
	}

	public record PlaceResponse(String id, String name, double latitude, double longitude) {
	}

	public record MemberResponse(
		Long id,
		Long userId,
		String name,
		String role,
		PlaceResponse start
	) {
	}

	public record MeetingResponse(
		Long groupId,
		String groupName,
		PlaceResponse place,
		LocalDate date
	) {
	}

	public record GroupResponse(
		Long id,
		String name,
		String inviteCode,
		Long currentUserId,
		int memberCount,
		int maxMembers,
		String lastPlace,
		List<MemberResponse> members,
		MeetingResponse meeting,
		String guestAccessToken,
		LocalDate meetingDate
	) {
	}

	public record RecommendationResponse(PlaceResponse place, double score, List<Double> memberDistancesKm) {
	}

	public record TransitLegResponse(
		String mode,
		String routeName,
		String startName,
		String endName,
		int sectionMinutes,
		int distanceMeters
	) {
	}

	public record TransitCoordinateResponse(double latitude, double longitude) {
	}

	public record TransitMapLineResponse(
		String mode,
		boolean walking,
		boolean approximate,
		List<TransitCoordinateResponse> points
	) {
	}

	public record TransitStopResponse(
		String name,
		double latitude,
		double longitude,
		boolean transfer
	) {
	}

	public record TransitOptionResponse(
		int totalMinutes,
		int fare,
		int transferCount,
		int totalWalkMeters,
		List<TransitLegResponse> legs,
		List<TransitMapLineResponse> mapLines,
		List<TransitStopResponse> mapStops
	) {
	}

	public record MemberTransitResponse(
		Long userId,
		String memberName,
		String startPlaceName,
		List<TransitOptionResponse> options,
		String error
	) {
		public MemberTransitResponse(Long userId, String memberName, String startPlaceName, List<TransitOptionResponse> options) { this(userId, memberName, startPlaceName, options, null); }
	}

	public record ErrorResponse(String error) {
	}
}
