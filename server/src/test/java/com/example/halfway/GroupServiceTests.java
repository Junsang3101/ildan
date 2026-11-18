package com.example.halfway;

import com.example.halfway.api.ApiDtos.ConfirmMeetingRequest;
import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.api.ApiDtos.MeetingResponse;
import com.example.halfway.api.ApiDtos.RecommendationResponse;
import com.example.halfway.api.ApiDtos.SetStartLocationRequest;
import com.example.halfway.service.GroupService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class GroupServiceTests {
	@Autowired
	private GroupService groupService;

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
}
