package com.example.halfway.repository;

import com.example.halfway.domain.GroupMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {
	List<GroupMember> findAllByGroupIdOrderById(Long groupId);

	List<GroupMember> findAllByUserId(Long userId);

	long countByGroupId(Long groupId);

	Optional<GroupMember> findByGroupIdAndUserId(Long groupId, Long userId);

	boolean existsByGroupIdAndUserId(Long groupId, Long userId);

	void deleteAllByGroupId(Long groupId);
}
