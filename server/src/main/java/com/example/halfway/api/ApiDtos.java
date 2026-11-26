package com.example.halfway.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public final class ApiDtos {
	private ApiDtos() {
	}

	public record CreateGroupRequest(
		@NotBlank @Size(max = 100) String name,
		@NotBlank @Size(max = 50) String nickname
	) {
	}

	public record JoinGroupRequest(
		@NotBlank @Size(max = 50) String inviteCode,
		@NotBlank @Size(max = 50) String nickname,
		@NotBlank String startPlaceId
	) {
	}

	public record SetStartLocationRequest(
		String placeId,
		@Size(max = 200) String name,
		Double latitude,
		Double longitude
	) {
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
		MeetingResponse meeting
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
		List<TransitCoordinateResponse> points
	) {
	}

	public record TransitOptionResponse(
		int totalMinutes,
		int fare,
		int transferCount,
		int totalWalkMeters,
		List<TransitLegResponse> legs,
		List<TransitMapLineResponse> mapLines
	) {
	}

	public record MemberTransitResponse(
		Long userId,
		String memberName,
		String startPlaceName,
		List<TransitOptionResponse> options
	) {
	}

	public record ErrorResponse(String error) {
	}
}
