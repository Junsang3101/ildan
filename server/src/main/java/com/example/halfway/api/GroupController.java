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
import com.example.halfway.api.ApiDtos.SetSharedLocationRequest;
import com.example.halfway.api.ApiDtos.SetStartLocationRequest;
import com.example.halfway.api.ApiDtos.SharedLocationResponse;
import com.example.halfway.domain.AppUser;
import com.example.halfway.service.GroupService;
import com.example.halfway.service.GoogleAccountService;
import com.example.halfway.service.PlaceCatalog;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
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
	private final GoogleAccountService googleAccountService;

	public GroupController(
		GroupService groupService,
		PlaceCatalog placeCatalog,
		GoogleAccountService googleAccountService
	) {
		this.groupService = groupService;
		this.placeCatalog = placeCatalog;
		this.googleAccountService = googleAccountService;
	}

	@GetMapping("/groups")
	public List<GroupResponse> listGroups(
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		return groupService.list(googleAccountService.resolveUserId(guestAccessToken));
	}

	@PostMapping("/groups")
	@ResponseStatus(HttpStatus.CREATED)
	public GroupResponse createGroup(@Valid @RequestBody CreateGroupRequest request) {
		Long accountUserId = googleAccountService.currentUser().map(AppUser::getId).orElse(null);
		return groupService.create(request, accountUserId);
	}

	@GetMapping("/groups/{groupId}")
	public GroupResponse getGroup(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		return groupService.get(groupId, googleAccountService.requireUserId(guestAccessToken));
	}

	@PostMapping("/groups/join")
	public GroupResponse joinGroup(@Valid @RequestBody JoinGroupRequest request) {
		Long accountUserId = googleAccountService.currentUser().map(AppUser::getId).orElse(null);
		return groupService.join(request, accountUserId);
	}

	@PostMapping("/groups/{groupId}/presence")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void recordGroupPresence(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		groupService.recordActivity(groupId, googleAccountService.requireUserId(guestAccessToken));
	}

	@PatchMapping("/groups/{groupId}/members/me/start-location")
	public MemberResponse setStartLocation(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken,
		@Valid @RequestBody SetStartLocationRequest request
	) {
		return groupService.setStartLocation(
			groupId, googleAccountService.requireUserId(guestAccessToken), request);
	}

	@PutMapping("/groups/{groupId}/members/me/shared-location")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void updateSharedLocation(
		@PathVariable Long groupId,
		@Valid @RequestBody SetSharedLocationRequest request
	) {
		groupService.updateSharedLocation(groupId, googleAccountService.requireGoogleUser().getId(), request);
	}

	@DeleteMapping("/groups/{groupId}/members/me/shared-location")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void clearSharedLocation(
		@PathVariable Long groupId
	) {
		groupService.clearSharedLocation(groupId, googleAccountService.requireGoogleUser().getId());
	}

	@GetMapping("/groups/{groupId}/shared-locations")
	public List<SharedLocationResponse> getSharedLocations(
		@PathVariable Long groupId
	) {
		return groupService.sharedLocations(groupId, googleAccountService.requireGoogleUser().getId());
	}

	@GetMapping("/groups/{groupId}/recommendations")
	public List<RecommendationResponse> getRecommendations(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		return groupService.recommendations(
			groupId, googleAccountService.requireUserId(guestAccessToken));
	}

	@GetMapping("/groups/{groupId}/transit-routes")
	public List<MemberTransitResponse> getTransitRoutes(
		@PathVariable Long groupId,
		@RequestParam double latitude,
		@RequestParam double longitude,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken,
		@RequestParam(required = false) Double startLatitude,
		@RequestParam(required = false) Double startLongitude
	) {
		return groupService.transitRoutes(
			groupId,
			latitude,
			longitude,
			googleAccountService.requireUserId(guestAccessToken),
			startLatitude,
			startLongitude);
	}

	@PutMapping("/groups/{groupId}/meeting")
	public MeetingResponse confirmMeeting(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken,
		@Valid @RequestBody ConfirmMeetingRequest request
	) {
		return groupService.confirmMeeting(
			groupId, googleAccountService.requireUserId(guestAccessToken), request);
	}

	@DeleteMapping("/groups/{groupId}/members/me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void leaveGroup(@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken) {
		groupService.leaveGroup(groupId, googleAccountService.requireUserId(guestAccessToken));
	}

	@DeleteMapping("/groups/{groupId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteGroup(
		@PathVariable Long groupId,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		groupService.deleteGroup(groupId, googleAccountService.requireUserId(guestAccessToken));
	}

	@GetMapping("/meetings")
	public List<MeetingResponse> getMeetings(
		@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
		@RequestHeader(value = "X-Guest-Token", required = false) String guestAccessToken
	) {
		return groupService.meetings(date, googleAccountService.resolveUserId(guestAccessToken));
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
