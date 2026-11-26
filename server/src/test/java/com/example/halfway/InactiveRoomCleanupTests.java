package com.example.halfway;

import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.domain.AppUser;
import com.example.halfway.repository.ConfirmedMeetingRepository;
import com.example.halfway.repository.GroupMemberRepository;
import com.example.halfway.repository.GroupRepository;
import com.example.halfway.repository.StartingLocationRepository;
import com.example.halfway.repository.UserRepository;
import com.example.halfway.service.GroupService;
import com.example.halfway.service.InactiveRoomCleanup;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class InactiveRoomCleanupTests {
	@Autowired
	private GroupService groupService;

	@Autowired
	private InactiveRoomCleanup inactiveRoomCleanup;

	@Autowired
	private GroupRepository groupRepository;

	@Autowired
	private GroupMemberRepository memberRepository;

	@Autowired
	private StartingLocationRepository locationRepository;

	@Autowired
	private ConfirmedMeetingRepository meetingRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void deletesInactiveRoomAndItsDataButKeepsRecentlyActiveRoom() {
		GroupResponse inactive = groupService.create(new CreateGroupRequest("오래된 방", "지민"));
		GroupResponse joined = groupService.join(
			new JoinGroupRequest(inactive.inviteCode(), "재현", "서울역"));
		GroupResponse active = groupService.create(new CreateGroupRequest("사용 중인 방", "수민"));

		LocalDateTime expiredAt = LocalDateTime.now().minusMinutes(11);
		jdbcTemplate.update("update rooms set last_activity_at = ? where room_id = ?", expiredAt, inactive.id());
		jdbcTemplate.update("update rooms set last_activity_at = ? where room_id = ?", expiredAt, active.id());
		groupService.recordActivity(active.id(), active.currentUserId());

		inactiveRoomCleanup.deleteInactiveRooms();

		assertThat(groupRepository.existsById(inactive.id())).isFalse();
		assertThat(memberRepository.countByGroupId(inactive.id())).isZero();
		assertThat(locationRepository.findByMemberId(joined.members().get(1).id())).isEmpty();
		assertThat(meetingRepository.findByGroupId(inactive.id())).isEmpty();
		assertThat(groupRepository.existsById(active.id())).isTrue();
		assertThat(userRepository.existsById(inactive.currentUserId())).isFalse();
		assertThat(userRepository.existsById(active.currentUserId())).isTrue();
	}

	@Test
	void keepsInactiveRoomThatContainsGoogleAccount() {
		AppUser account = userRepository.saveAndFlush(
			new AppUser("Google 사용자", "cleanup-sub-" + System.nanoTime(), "keep@example.com"));
		GroupResponse accountGroup = groupService.create(
			new CreateGroupRequest("계정 그룹", "무시"), account.getId());
		jdbcTemplate.update(
			"update rooms set last_activity_at = ? where room_id = ?",
			LocalDateTime.now().minusMinutes(11),
			accountGroup.id());

		inactiveRoomCleanup.deleteInactiveRooms();

		assertThat(groupRepository.existsById(accountGroup.id())).isTrue();
		assertThat(userRepository.existsById(account.getId())).isTrue();
	}
}
