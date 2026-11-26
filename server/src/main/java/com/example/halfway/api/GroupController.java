package com.example.halfway.api;

import com.example.halfway.api.ApiDtos.ConfirmMeetingRequest;
import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.api.ApiDtos.MeetingResponse;
import com.example.halfway.api.ApiDtos.MemberResponse;
import com.example.halfway.api.ApiDtos.MemberTransitResponse;
import com.example.halfway.api.ApiDtos.PlaceResponse;
import com.example.halfway.api.ApiDtos.RecommendationResponse;
import com.example.halfway.api.ApiDtos.SetStartLocationRequest;
import com.example.halfway.service.GroupService;
import com.example.halfway.service.PlaceCatalog;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class GroupController {
	private final GroupService groupService;
	private final PlaceCatalog placeCatalog;

	public GroupController(GroupService groupService, PlaceCatalog placeCatalog) {
		this.groupService = groupService;
		this.placeCatalog = placeCatalog;
	}

	@GetMapping("/groups")
	public List<GroupResponse> listGroups(@RequestParam(required = false) Long userId) {
		return groupService.list(userId);
	}

	@PostMapping("/groups")
	@ResponseStatus(HttpStatus.CREATED)
	public GroupResponse createGroup(@Valid @RequestBody CreateGroupRequest request) {
		return groupService.create(request);
	}

	@GetMapping("/groups/{groupId}")
	public GroupResponse getGroup(@PathVariable Long groupId) {
		return groupService.get(groupId);
	}

	@PostMapping("/groups/join")
	public GroupResponse joinGroup(@Valid @RequestBody JoinGroupRequest request) {
		return groupService.join(request);
	}

	@PostMapping("/groups/{groupId}/presence")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void recordGroupPresence(
		@PathVariable Long groupId,
		@RequestHeader("X-User-Id") Long userId
	) {
		groupService.recordActivity(groupId, userId);
	}

	@PatchMapping("/groups/{groupId}/members/me/start-location")
	public MemberResponse setStartLocation(
		@PathVariable Long groupId,
		@RequestHeader("X-User-Id") Long userId,
		@Valid @RequestBody SetStartLocationRequest request
	) {
		return groupService.setStartLocation(groupId, userId, request);
	}

	@GetMapping("/groups/{groupId}/recommendations")
	public List<RecommendationResponse> getRecommendations(@PathVariable Long groupId) {
		return groupService.recommendations(groupId);
	}

	@GetMapping("/groups/{groupId}/transit-routes")
	public List<MemberTransitResponse> getTransitRoutes(
		@PathVariable Long groupId,
		@RequestParam double latitude,
		@RequestParam double longitude
	) {
		return groupService.transitRoutes(groupId, latitude, longitude);
	}

	@PutMapping("/groups/{groupId}/meeting")
	public MeetingResponse confirmMeeting(
		@PathVariable Long groupId,
		@RequestHeader("X-User-Id") Long userId,
		@Valid @RequestBody ConfirmMeetingRequest request
	) {
		return groupService.confirmMeeting(groupId, userId, request);
	}

	@GetMapping("/meetings")
	public List<MeetingResponse> getMeetings(
		@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
		@RequestParam(required = false) Long userId
	) {
		return groupService.meetings(date, userId);
	}

	@GetMapping("/places")
	public List<PlaceResponse> searchPlaces(@RequestParam(required = false) String query) {
		return placeCatalog.search(query);
	}

	@GetMapping("/healthz")
	public String health() {
		return "ok";
	}
}
