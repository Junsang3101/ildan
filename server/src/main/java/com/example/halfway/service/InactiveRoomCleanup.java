package com.example.halfway.service;

import com.example.halfway.domain.GroupMember;
import com.example.halfway.domain.GroupRoom;
import com.example.halfway.repository.ConfirmedMeetingRepository;
import com.example.halfway.repository.GroupMemberRepository;
import com.example.halfway.repository.GroupRepository;
import com.example.halfway.repository.StartingLocationRepository;
import com.example.halfway.repository.UserRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class InactiveRoomCleanup {
	private static final long INACTIVE_MINUTES = 10;

	private final GroupRepository groupRepository;
	private final GroupMemberRepository memberRepository;
	private final StartingLocationRepository locationRepository;
	private final ConfirmedMeetingRepository meetingRepository;
	private final UserRepository userRepository;
	private final LiveLocationRegistry liveLocationRegistry;

	public InactiveRoomCleanup(
		GroupRepository groupRepository,
		GroupMemberRepository memberRepository,
		StartingLocationRepository locationRepository,
		ConfirmedMeetingRepository meetingRepository,
		UserRepository userRepository,
		LiveLocationRegistry liveLocationRegistry
	) {
		this.groupRepository = groupRepository;
		this.memberRepository = memberRepository;
		this.locationRepository = locationRepository;
		this.meetingRepository = meetingRepository;
		this.userRepository = userRepository;
		this.liveLocationRegistry = liveLocationRegistry;
	}

	@Scheduled(initialDelay = 60_000, fixedDelay = 60_000)
	@Transactional
	public void deleteInactiveRooms() {
		LocalDateTime cutoff = LocalDateTime.now().minusMinutes(INACTIVE_MINUTES);
		List<GroupRoom> inactiveRooms = groupRepository.findInactiveBefore(cutoff);
		for (GroupRoom room : inactiveRooms) {
			List<GroupMember> members = memberRepository.findAllByGroupIdOrderById(room.getId());
			boolean hasGoogleAccount = userRepository.findAllById(
					members.stream().map(GroupMember::getUserId).toList())
				.stream()
				.anyMatch(user -> user.isGoogleAccount());
			if (hasGoogleAccount) {
				continue;
			}
			List<Long> memberIds = members.stream().map(GroupMember::getId).toList();
			locationRepository.deleteAllByMemberIdIn(memberIds);
			memberRepository.deleteAllByGroupId(room.getId());
			meetingRepository.deleteByGroupId(room.getId());
			groupRepository.delete(room);
			liveLocationRegistry.removeByGroupId(room.getId());
		}
		if (!inactiveRooms.isEmpty()) {
			userRepository.deleteOrphanedUsers();
		}
	}
}
