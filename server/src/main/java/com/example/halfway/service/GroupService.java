package com.example.halfway.service;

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
import com.example.halfway.api.ApiDtos.TransitOptionResponse;
import com.example.halfway.domain.AppUser;
import com.example.halfway.domain.ConfirmedMeeting;
import com.example.halfway.domain.GroupMember;
import com.example.halfway.domain.GroupRoom;
import com.example.halfway.domain.StartingLocation;
import com.example.halfway.repository.ConfirmedMeetingRepository;
import com.example.halfway.repository.GroupMemberRepository;
import com.example.halfway.repository.GroupRepository;
import com.example.halfway.repository.StartingLocationRepository;
import com.example.halfway.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class GroupService {
	private static final int MAX_MEMBERS = 6;

	private final UserRepository userRepository;
	private final GroupRepository groupRepository;
	private final GroupMemberRepository memberRepository;
	private final StartingLocationRepository locationRepository;
	private final ConfirmedMeetingRepository meetingRepository;
	private final PlaceCatalog placeCatalog;
	private final OdsayTransitService odsayTransitService;
	private final LiveLocationRegistry liveLocationRegistry;
	private final GoogleAccountService googleAccountService;

	public GroupService(
		UserRepository userRepository,
		GroupRepository groupRepository,
		GroupMemberRepository memberRepository,
		StartingLocationRepository locationRepository,
		ConfirmedMeetingRepository meetingRepository,
		PlaceCatalog placeCatalog,
		OdsayTransitService odsayTransitService,
		LiveLocationRegistry liveLocationRegistry,
		GoogleAccountService googleAccountService
	) {
		this.userRepository = userRepository;
		this.groupRepository = groupRepository;
		this.memberRepository = memberRepository;
		this.locationRepository = locationRepository;
		this.meetingRepository = meetingRepository;
		this.placeCatalog = placeCatalog;
		this.odsayTransitService = odsayTransitService;
		this.liveLocationRegistry = liveLocationRegistry;
		this.googleAccountService = googleAccountService;
	}

	@Transactional
	public GroupResponse create(CreateGroupRequest request) {
		return create(request, null);
	}

	@Transactional
	public GroupResponse create(CreateGroupRequest request, Long accountUserId) {
		String guestAccessToken = null;
		AppUser user;
		if (accountUserId == null) {
			GoogleAccountService.GuestIdentity guest = googleAccountService.createGuest(request.nickname().trim());
			user = guest.user();
			guestAccessToken = guest.accessToken();
		} else {
			user = userRepository.findById(accountUserId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "로그인 계정을 찾을 수 없습니다."));
		}
		String inviteCode = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
		GroupRoom room = groupRepository.saveAndFlush(new GroupRoom(request.name().trim(), inviteCode, user.getId()));
		room.setMeetingDate(request.date());
		memberRepository.save(new GroupMember(room.getId(), user.getId()));
		return toResponse(room, user.getId(), guestAccessToken);
	}

	@Transactional(readOnly = true)
	public List<GroupResponse> list(Long userId) {
		if (userId == null) {
			return List.of();
		}
		List<GroupRoom> rooms = memberRepository.findAllByUserId(userId).stream()
			.map(member -> groupRepository.findById(member.getGroupId()).orElse(null))
			.filter(room -> room != null)
			.toList();
		return rooms.stream().map(room -> toResponse(room, userId)).toList();
	}

	@Transactional(readOnly = true)
	public GroupResponse get(Long groupId) {
		return get(groupId, null);
	}

	@Transactional(readOnly = true)
	public GroupResponse get(Long groupId, Long userId) {
		GroupRoom room = requireGroup(groupId);
		requireMember(groupId, userId);
		return toResponse(room, userId);
	}

	@Transactional
	public GroupResponse join(JoinGroupRequest request) {
		return join(request, null);
	}

	@Transactional
	public GroupResponse join(JoinGroupRequest request, Long accountUserId) {
		GroupRoom room = groupRepository.findByInviteCodeForUpdate(request.inviteCode().trim())
			.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "초대 코드를 찾을 수 없습니다."));
		long memberCount = memberRepository.countByGroupId(room.getId());
		if (memberCount >= MAX_MEMBERS) {
			throw new ApiException(HttpStatus.CONFLICT, "그룹에 빈 자리가 없습니다.");
		}
		String guestAccessToken = null;
		AppUser user;
		if (accountUserId == null) {
			GoogleAccountService.GuestIdentity guest = googleAccountService.createGuest(request.nickname().trim());
			user = guest.user();
			guestAccessToken = guest.accessToken();
		} else {
			user = userRepository.findById(accountUserId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "로그인 계정을 찾을 수 없습니다."));
		}
		if (memberRepository.findByGroupIdAndUserId(room.getId(), user.getId()).isPresent()) {
			throw new ApiException(HttpStatus.CONFLICT, "이미 그룹 멤버입니다.");
		}
		GroupMember member = memberRepository.saveAndFlush(new GroupMember(room.getId(), user.getId()));
		PlaceResponse start = resolvePlace(
			request.startPlaceId(), request.startName(), request.startLatitude(), request.startLongitude());
		locationRepository.save(new StartingLocation(member.getId(), start.name(), start.latitude(), start.longitude()));
		room.recordActivity();
		return toResponse(room, user.getId(), guestAccessToken);
	}

	@Transactional
	public void recordActivity(Long groupId, Long userId) {
		requireMember(groupId, userId);
		requireGroup(groupId).recordActivity();
	}

	@Transactional
	public MemberResponse setStartLocation(Long groupId, Long userId, SetStartLocationRequest request) {
		GroupMember member = requireMember(groupId, userId);
		PlaceResponse place = resolvePlace(request.placeId(), request.name(), request.latitude(), request.longitude());
		StartingLocation location = locationRepository.findByMemberId(member.getId())
			.orElseGet(() -> new StartingLocation(member.getId(), place.name(), place.latitude(), place.longitude()));
		location.update(place.name(), place.latitude(), place.longitude());
		locationRepository.save(location);
		AppUser user = userRepository.findById(userId)
			.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다."));
		GroupRoom room = requireGroup(groupId);
		room.recordActivity();
		return new MemberResponse(member.getId(), userId, user.getNickname(),
			room.getHostUserId().equals(userId) ? "그룹장" : "멤버", place);
	}

	public void updateSharedLocation(Long groupId, Long userId, SetSharedLocationRequest request) {
		requireMember(groupId, userId);
		if (request.latitude() == null || request.longitude() == null
			|| !Double.isFinite(request.latitude()) || !Double.isFinite(request.longitude())
			|| request.latitude() < -90 || request.latitude() > 90
			|| request.longitude() < -180 || request.longitude() > 180) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "현재 위치 좌표가 올바르지 않습니다.");
		}
		liveLocationRegistry.update(groupId, userId, request.latitude(), request.longitude());
	}

	public void clearSharedLocation(Long groupId, Long userId) {
		requireMember(groupId, userId);
		liveLocationRegistry.remove(groupId, userId);
	}

	@Transactional(readOnly = true)
	public List<SharedLocationResponse> sharedLocations(Long groupId, Long userId) {
		requireMember(groupId, userId);
		List<GroupMember> members = memberRepository.findAllByGroupIdOrderById(groupId);
		Map<Long, String> memberNames = new HashMap<>();
		userRepository.findAllById(members.stream().map(GroupMember::getUserId).toList())
			.forEach(user -> memberNames.put(user.getId(), user.getNickname()));
		return liveLocationRegistry.findByGroupId(groupId).stream()
			.map(location -> new SharedLocationResponse(
				location.userId(),
				memberNames.get(location.userId()),
				location.latitude(),
				location.longitude()))
			.toList();
	}

	@Transactional(readOnly = true)
	public List<RecommendationResponse> recommendations(Long groupId) {
		return recommendations(groupId, null);
	}

	@Transactional(readOnly = true)
	public List<RecommendationResponse> recommendations(Long groupId, Long userId) {
		requireGroup(groupId);
		requireMember(groupId, userId);
		List<GroupMember> members = memberRepository.findAllByGroupIdOrderById(groupId);
		List<StartingLocation> starts = locationRepository.findAllByMemberIdIn(
			members.stream().map(GroupMember::getId).toList());
		if (members.size() < 2 || starts.size() != members.size()) {
			return List.of();
		}
		List<RecommendationResponse> recommendations = placeCatalog.search(null).stream()
			.map(place -> {
				List<Double> distances = starts.stream()
					.map(start -> distanceKm(start.getLatitude(), start.getLongitude(),
						place.latitude(), place.longitude()))
					.toList();
				double mean = distances.stream().mapToDouble(Double::doubleValue).average().orElse(0);
				double range = distances.stream().mapToDouble(Double::doubleValue).max().orElse(0)
					- distances.stream().mapToDouble(Double::doubleValue).min().orElse(0);
				return new RecommendationResponse(place, mean + range, distances);
			})
			.sorted(Comparator.comparingDouble(RecommendationResponse::score))
			.limit(5)
			.toList();
		return recommendations;
	}

	public List<MemberTransitResponse> transitRoutes(Long groupId, double latitude, double longitude) {
		return transitRoutes(groupId, latitude, longitude, null, null, null);
	}

	public List<MemberTransitResponse> transitRoutes(
		Long groupId,
		double latitude,
		double longitude,
		Long currentUserId,
		Double currentStartLatitude,
		Double currentStartLongitude
	) {
		if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "약속 위치 좌표가 올바르지 않습니다.");
		}
		requireGroup(groupId);
		requireMember(groupId, currentUserId);
		boolean hasStartLatitude = currentStartLatitude != null;
		boolean hasStartLongitude = currentStartLongitude != null;
		if (hasStartLatitude != hasStartLongitude) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "현재 위치 좌표를 모두 보내야 합니다.");
		}
		boolean hasCurrentLocation = hasStartLatitude;
		if (hasCurrentLocation) {
			if (currentUserId == null) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "현재 위치를 사용할 사용자 정보가 필요합니다.");
			}
			if (!Double.isFinite(currentStartLatitude) || !Double.isFinite(currentStartLongitude)
				|| currentStartLatitude < -90 || currentStartLatitude > 90
				|| currentStartLongitude < -180 || currentStartLongitude > 180) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "현재 위치 좌표가 올바르지 않습니다.");
			}
			requireMember(groupId, currentUserId);
		}
		List<GroupMember> members = memberRepository.findAllByGroupIdOrderById(groupId);
		List<Long> memberIds = members.stream().map(GroupMember::getId).toList();
		Map<Long, StartingLocation> locations = new HashMap<>();
		locationRepository.findAllByMemberIdIn(memberIds)
			.forEach(location -> locations.put(location.getMemberId(), location));
		Map<Long, AppUser> users = new HashMap<>();
		userRepository.findAllById(members.stream().map(GroupMember::getUserId).toList())
			.forEach(user -> users.put(user.getId(), user));

		return members.stream().map(member -> {
			AppUser user = users.get(member.getUserId());
			StartingLocation start = locations.get(member.getId());
			boolean useCurrentLocation = hasCurrentLocation && currentUserId.equals(member.getUserId());
			List<TransitOptionResponse> options;
			String error = null;
			try { options = start == null && !useCurrentLocation
				? List.of()
				: odsayTransitService.routes(
					useCurrentLocation ? currentStartLatitude : start.getLatitude(),
					useCurrentLocation ? currentStartLongitude : start.getLongitude(),
					latitude,
					longitude);
			} catch (ApiException exception) {
				options = List.of();
				error = "대중교통 경로 조회 실패: 서버 또는 ODsay 응답을 확인해 주세요.";
			}
			return new MemberTransitResponse(
				member.getUserId(),
				user.getNickname(),
				useCurrentLocation ? "현재 위치" : start == null ? null : start.getName(),
				options, error
			);
		}).toList();
	}

	@Transactional
	public void leaveGroup(Long groupId, Long userId) {
		GroupRoom room = requireGroup(groupId);
		GroupMember member = requireMember(groupId, userId);
		if (room.getHostUserId().equals(userId)) {
			deleteGroup(groupId, userId);
			return;
		}
		locationRepository.deleteAllByMemberIdIn(List.of(member.getId()));
		memberRepository.delete(member);
		liveLocationRegistry.remove(groupId, userId);
		room.recordActivity();
	}

	@Transactional
	public void deleteGroup(Long groupId, Long userId) {
		GroupRoom room = requireGroup(groupId);
		requireMember(groupId, userId);
		if (!room.getHostUserId().equals(userId)) {
			throw new ApiException(HttpStatus.FORBIDDEN, "그룹은 그룹장만 삭제할 수 있습니다.");
		}
		List<Long> memberIds = memberRepository.findAllByGroupIdOrderById(groupId).stream()
			.map(GroupMember::getId)
			.toList();
		locationRepository.deleteAllByMemberIdIn(memberIds);
		memberRepository.deleteAllByGroupId(groupId);
		meetingRepository.deleteByGroupId(groupId);
		groupRepository.delete(room);
		liveLocationRegistry.removeByGroupId(groupId);
		userRepository.deleteOrphanedUsers();
	}

	@Transactional
	public MeetingResponse confirmMeeting(Long groupId, Long userId, ConfirmMeetingRequest request) {
		GroupRoom room = requireGroup(groupId);
		requireMember(groupId, userId);
		if (!room.getHostUserId().equals(userId)) {
			throw new ApiException(HttpStatus.FORBIDDEN, "약속 위치는 그룹장만 변경할 수 있습니다.");
		}
		PlaceResponse place = resolvePlace(request.placeId(), request.name(), request.latitude(), request.longitude());
		LocalDate date = room.getMeetingDate() != null ? room.getMeetingDate() : request.date() == null ? LocalDate.now(ZoneId.of("Asia/Seoul")) : request.date();
		ConfirmedMeeting meeting = new ConfirmedMeeting(
			groupId, place.name(), place.latitude(), place.longitude(), date);
		meetingRepository.save(meeting);
		room.recordActivity();
		return toMeetingResponse(room, meeting);
	}

	@Transactional(readOnly = true)
	public List<MeetingResponse> meetings(LocalDate date, Long userId) {
		LocalDate requestedDate = date == null ? LocalDate.now(ZoneId.of("Asia/Seoul")) : date;
		List<ConfirmedMeeting> meetings;
		if (userId == null) {
			return List.of();
		} else {
			List<Long> groupIds = memberRepository.findAllByUserId(userId).stream()
				.map(GroupMember::getGroupId).toList();
			if (groupIds.isEmpty()) {
				return List.of();
			}
			meetings = meetingRepository.findAllByGroupIdInOrderByGroupId(groupIds).stream()
				.filter(meeting -> meeting.getMeetingDate().equals(requestedDate))
				.toList();
		}
		Map<Long, GroupRoom> rooms = new HashMap<>();
		return meetings.stream().map(meeting -> {
			GroupRoom room = rooms.computeIfAbsent(meeting.getGroupId(), id -> requireGroup(id));
			return toMeetingResponse(room, meeting);
		}).toList();
	}

	private GroupResponse toResponse(GroupRoom room, Long currentUserId) {
		return toResponse(room, currentUserId, null);
	}

	private GroupResponse toResponse(GroupRoom room, Long currentUserId, String guestAccessToken) {
		List<GroupMember> members = memberRepository.findAllByGroupIdOrderById(room.getId());
		Map<Long, StartingLocation> locations = new HashMap<>();
		locationRepository.findAllByMemberIdIn(members.stream().map(GroupMember::getId).toList())
			.forEach(location -> locations.put(location.getMemberId(), location));
		List<Long> userIds = members.stream().map(GroupMember::getUserId).toList();
		Map<Long, AppUser> users = new HashMap<>();
		userRepository.findAllById(userIds).forEach(user -> users.put(user.getId(), user));

		List<MemberResponse> memberResponses = members.stream().map(member -> {
			AppUser user = users.get(member.getUserId());
			StartingLocation location = locations.get(member.getId());
			PlaceResponse place = location == null ? null : new PlaceResponse(
				location.getName(), location.getName(), location.getLatitude(), location.getLongitude());
			return new MemberResponse(member.getId(), member.getUserId(), user.getNickname(),
				room.getHostUserId().equals(member.getUserId()) ? "그룹장" : "멤버", place);
		}).toList();

		ConfirmedMeeting meeting = meetingRepository.findByGroupId(room.getId()).orElse(null);
		String lastPlace = meeting == null ? "" : meeting.getName();
		return new GroupResponse(room.getId(), room.getName(), room.getInviteCode(), currentUserId,
			members.size(), MAX_MEMBERS, lastPlace, memberResponses,
			meeting == null ? null : toMeetingResponse(room, meeting), guestAccessToken, room.getMeetingDate());
	}

	private MeetingResponse toMeetingResponse(GroupRoom room, ConfirmedMeeting meeting) {
		PlaceResponse place = new PlaceResponse(meeting.getName(), meeting.getName(),
			meeting.getLatitude(), meeting.getLongitude());
		return new MeetingResponse(room.getId(), room.getName(), place, meeting.getMeetingDate());
	}

	private GroupMember requireMember(Long groupId, Long userId) {
		requireGroup(groupId);
		if (userId == null) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, "사용자 정보를 확인할 수 없습니다.");
		}
		return memberRepository.findByGroupIdAndUserId(groupId, userId)
			.orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "그룹 멤버가 아닙니다."));
	}

	private GroupRoom requireGroup(Long groupId) {
		return groupRepository.findById(groupId)
			.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "그룹을 찾을 수 없습니다."));
	}

	private PlaceResponse resolvePlace(String placeId, String name, Double latitude, Double longitude) {
		if (placeId != null && !placeId.isBlank()) {
			return placeCatalog.require(placeId.trim());
		}
		return placeCatalog.custom(name, latitude, longitude);
	}

	private static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
		double lat1Rad = Math.toRadians(lat1);
		double lat2Rad = Math.toRadians(lat2);
		double deltaLat = Math.toRadians(lat2 - lat1);
		double deltaLon = Math.toRadians(lon2 - lon1);
		double a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2)
			+ Math.cos(lat1Rad) * Math.cos(lat2Rad)
			* Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
		return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
	}
}
