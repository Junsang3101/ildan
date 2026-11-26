package com.example.halfway;

import com.example.halfway.api.ApiDtos.ConfirmMeetingRequest;
import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.api.ApiDtos.MeetingResponse;
import com.example.halfway.api.ApiDtos.RecommendationResponse;
import com.example.halfway.api.ApiDtos.SetStartLocationRequest;
import com.example.halfway.repository.GroupRepository;
import com.example.halfway.service.GroupService;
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
		List<RecommendationResponse> recommendations = groupService.recommendations(created.id());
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
	void rejectsInvalidTransitDestinationCoordinates() {
		GroupResponse created = groupService.create(new CreateGroupRequest("경로 좌표 확인", "지민"));

		assertThatThrownBy(() -> groupService.transitRoutes(created.id(), 91, 127))
			.isInstanceOfSatisfying(
				com.example.halfway.service.ApiException.class,
				exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}
}
