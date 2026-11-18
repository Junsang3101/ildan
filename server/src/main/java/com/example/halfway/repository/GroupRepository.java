package com.example.halfway.repository;

import com.example.halfway.domain.GroupRoom;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GroupRepository extends JpaRepository<GroupRoom, Long> {
	List<GroupRoom> findAllByOrderByIdDesc();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select groupRoom from GroupRoom groupRoom where groupRoom.inviteCode = :inviteCode")
	Optional<GroupRoom> findByInviteCodeForUpdate(@Param("inviteCode") String inviteCode);
}
