package com.example.halfway.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "room_members", uniqueConstraints = {
	@UniqueConstraint(name = "uk_room_member_group_user", columnNames = {"room_id", "user_id"})
})
public class GroupMember {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "room_member_id")
	private Long id;

	@Column(name = "room_id", nullable = false)
	private Long groupId;

	@Column(name = "user_id", nullable = false)
	private Long userId;

	@Column(name = "joined_at", nullable = false)
	private LocalDateTime joinedAt = LocalDateTime.now();

	protected GroupMember() {
	}

	public GroupMember(Long groupId, Long userId) {
		this.groupId = groupId;
		this.userId = userId;
	}

	public Long getId() {
		return id;
	}

	public Long getGroupId() {
		return groupId;
	}

	public Long getUserId() {
		return userId;
	}
}
