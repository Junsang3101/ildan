package com.example.halfway;

import com.example.halfway.api.ApiDtos.ConfirmMeetingRequest;
import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.api.ApiDtos.MeetingResponse;
import com.example.halfway.api.ApiDtos.RecommendationResponse;
import com.example.halfway.api.ApiDtos.SetSharedLocationRequest;
import com.example.halfway.api.ApiDtos.SetStartLocationRequest;
import com.example.halfway.api.ApiDtos.SharedLocationResponse;
import com.example.halfway.domain.AppUser;
import com.example.halfway.repository.GroupRepository;
import com.example.halfway.repository.UserRepository;
import com.example.halfway.service.GroupService;
import com.example.halfway.service.GoogleAccountService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class GroupServiceTests {
	@Autowired
	private GroupService groupService;

	@Autowired
	private GroupRepository groupRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoogleAccountService googleAccountService;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void createsAndJoinsGroupRecommendsPlacesAndConfirmsMeeting() {
		GroupResponse created = groupService.create(new CreateGroupRequest("대학 동기들", "지민"));
		GroupResponse joined = groupService.join(
			new JoinGroupRequest(created.inviteCode(), "재현", "서울역"));

		assertThat(joined.memberCount()).isEqualTo(2);
		assertThat(joined.currentUserId()).isNotNull();

		groupService.setStartLocation(created.id(), created.currentUserId(),
			new SetStartLocationRequest("홍대입구역", null, null, null));
		List<RecommendationResponse> recommendations =
			groupService.recommendations(created.id(), created.currentUserId());
		assertThat(recommendations).hasSize(5);
		assertThat(recommendations).isSortedAccordingTo(
			java.util.Comparator.comparingDouble(RecommendationResponse::score));

		LocalDate meetingDate = LocalDate.of(2026, 11, 18);
		MeetingResponse meeting = groupService.confirmMeeting(created.id(),
			created.currentUserId(),
			new ConfirmMeetingRequest("서울역", null, null, null, meetingDate));

		assertThat(meeting.place().name()).isEqualTo("서울역");
		assertThat(groupService.meetings(meetingDate, created.currentUserId()))
			.extracting(MeetingResponse::groupId)
			.containsExactly(created.id());
		assertThat(groupService.meetings(meetingDate, null)).isEmpty();
		assertThat(groupService.list(null)).isEmpty();
	}

	@Test
	void rejectsUnknownInviteCodes() {
		assertThatThrownBy(() -> groupService.join(
			new JoinGroupRequest("not-a-code", "지민", "서울역")))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
	}

	@Test
	void createsAccountGroupWithExistingGoogleUser() {
		AppUser account = userRepository.saveAndFlush(
			new AppUser("Google 사용자", "google-sub-" + System.nanoTime(), "user@example.com"));

		GroupResponse group = groupService.create(
			new CreateGroupRequest("계정 그룹", "무시되는 닉네임"), account.getId());

		assertThat(group.currentUserId()).isEqualTo(account.getId());
		assertThat(userRepository.findById(account.getId()).orElseThrow().getEmail())
			.isEqualTo("user@example.com");
		assertThat(groupService.list(account.getId())).extracting(GroupResponse::id)
			.containsExactly(group.id());
	}

	@Test
	void createsOneDatabaseUserForEachGoogleSubjectWithoutLinkingGuestUsers() {
		AppUser guest = userRepository.saveAndFlush(new AppUser("같은 닉네임"));
		String subject = "google-sub-" + System.nanoTime();

		AppUser firstLogin = googleAccountService.findOrCreate(subject, "same@example.com", "같은 닉네임");
		AppUser repeatedLogin = googleAccountService.findOrCreate(subject, "updated@example.com", "새 이름");

		assertThat(firstLogin.getId()).isNotEqualTo(guest.getId());
		assertThat(repeatedLogin.getId()).isEqualTo(firstLogin.getId());
		assertThat(repeatedLogin.getGoogleSubject()).isEqualTo(subject);
		assertThat(repeatedLogin.getEmail()).isEqualTo("same@example.com");
	}

	@Test
	void onlyHostCanDeleteGroupAndGoogleAccountSurvivesDeletion() {
		AppUser account = userRepository.saveAndFlush(
			new AppUser("Google 사용자", "google-sub-" + System.nanoTime(), "owner@example.com"));
		GroupResponse created = groupService.create(new CreateGroupRequest("삭제 권한", "무시"), account.getId());
		GroupResponse joined = groupService.join(
			new JoinGroupRequest(created.inviteCode(), "게스트", "서울역"));

		assertThatThrownBy(() -> groupService.deleteGroup(created.id(), joined.currentUserId()))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

		groupService.deleteGroup(created.id(), account.getId());

		assertThat(groupRepository.existsById(created.id())).isFalse();
		assertThat(userRepository.existsById(account.getId())).isTrue();
		assertThat(userRepository.existsById(joined.currentUserId())).isFalse();
	}

	@Test
	void recordsActivityOnlyForGroupMembers() {
		GroupResponse created = groupService.create(new CreateGroupRequest("온라인 그룹", "지민"));
		LocalDateTime expiredAt = LocalDateTime.now().minusMinutes(11);
		jdbcTemplate.update("update rooms set last_activity_at = ? where room_id = ?", expiredAt, created.id());

		groupService.recordActivity(created.id(), created.currentUserId());

		assertThat(groupRepository.findById(created.id()).orElseThrow().getLastActivityAt())
			.isAfter(expiredAt);
		assertThatThrownBy(() -> groupService.recordActivity(created.id(), -1L))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
	}

	@Test
	void onlyGroupHostCanChangeMeetingLocation() {
		GroupResponse created = groupService.create(new CreateGroupRequest("약속 권한 확인", "지민"));
		GroupResponse joined = groupService.join(
			new JoinGroupRequest(created.inviteCode(), "재현", "서울역"));

		assertThatThrownBy(() -> groupService.confirmMeeting(created.id(), joined.currentUserId(),
			new ConfirmMeetingRequest("홍대입구역", null, null, null, LocalDate.now())))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

		assertThat(groupService.confirmMeeting(created.id(), created.currentUserId(),
			new ConfirmMeetingRequest("서울역", null, null, null, LocalDate.now())).place().name())
			.isEqualTo("서울역");
	}

	@Test
	void confirmsCustomPlaceCoordinatesForKakaoSearchResults() {
		GroupResponse group = groupService.create(new CreateGroupRequest("검색 장소 확정", "지민"));

		MeetingResponse meeting = groupService.confirmMeeting(group.id(), group.currentUserId(),
			new ConfirmMeetingRequest(null, "검색한 카페", 37.5665, 126.978, LocalDate.now()));

		assertThat(meeting.place().name()).isEqualTo("검색한 카페");
		assertThat(meeting.place().latitude()).isEqualTo(37.5665);
		assertThat(meeting.place().longitude()).isEqualTo(126.978);
	}

	@Test
	void rejectsInvalidTransitDestinationCoordinates() {
		GroupResponse created = groupService.create(new CreateGroupRequest("경로 좌표 확인", "지민"));

		assertThatThrownBy(() -> groupService.transitRoutes(created.id(), 91, 127))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void rejectsIncompleteTemporaryCurrentLocation() {
		GroupResponse created = groupService.create(new CreateGroupRequest("GPS 좌표 확인", "지민"));

		assertThatThrownBy(() -> groupService.transitRoutes(
			created.id(), 37.5, 127.0, created.currentUserId(), 37.55, null))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void rejectsTemporaryCurrentLocationForNonMembers() {
		GroupResponse created = groupService.create(new CreateGroupRequest("GPS 권한 확인", "지민"));

		assertThatThrownBy(() -> groupService.transitRoutes(
			created.id(), 37.5, 127.0, -1L, 37.55, 127.01))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
	}

	@Test
	void sharesLiveLocationOnlyWithGroupMembersAndRemovesItWhenSharingStops() {
		GroupResponse created = groupService.create(new CreateGroupRequest("GPS 공유 확인", "지민"));
		GroupResponse joined = groupService.join(
			new JoinGroupRequest(created.inviteCode(), "재현", "서울역"));

		groupService.updateSharedLocation(created.id(), created.currentUserId(),
			new SetSharedLocationRequest(37.5665, 126.978));

		assertThat(groupService.sharedLocations(created.id(), joined.currentUserId()))
			.containsExactly(new SharedLocationResponse(created.currentUserId(), "지민", 37.5665, 126.978));
		assertThat(groupService.get(created.id(), created.currentUserId()).members())
			.filteredOn(member -> member.userId().equals(created.currentUserId()))
			.allSatisfy(member -> assertThat(member.start()).isNull());

		groupService.clearSharedLocation(created.id(), created.currentUserId());

		assertThat(groupService.sharedLocations(created.id(), joined.currentUserId())).isEmpty();
		assertThatThrownBy(() -> groupService.sharedLocations(created.id(), -1L))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
	}

	@Test
	void rejectsInvalidLiveLocationCoordinates() {
		GroupResponse created = groupService.create(new CreateGroupRequest("GPS 좌표 범위 확인", "지민"));

		assertThatThrownBy(() -> groupService.updateSharedLocation(created.id(), created.currentUserId(),
			new SetSharedLocationRequest(91.0, 127.0)))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void guestAccessTokenIsRequiredInsteadOfTrustingPublicUserIds() {
		GroupResponse group = groupService.create(new CreateGroupRequest("게스트 인증", "지민"));

		assertThat(group.guestAccessToken()).isNotBlank();
		assertThat(googleAccountService.requireUserId(group.guestAccessToken()))
			.isEqualTo(group.currentUserId());
		assertThat(googleAccountService.resolveUserId(String.valueOf(group.currentUserId()))).isNull();
		assertThatThrownBy(() -> groupService.get(group.id(), null))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}
}
