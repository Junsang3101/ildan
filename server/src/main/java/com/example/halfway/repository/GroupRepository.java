package com.example.halfway.repository;

import com.example.halfway.domain.GroupRoom;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface GroupRepository extends JpaRepository<GroupRoom, Long> {
	List<GroupRoom> findAllByOrderByIdDesc();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select groupRoom from GroupRoom groupRoom where groupRoom.inviteCode = :inviteCode")
	Optional<GroupRoom> findByInviteCodeForUpdate(@Param("inviteCode") String inviteCode);

	@Query("""
		select groupRoom from GroupRoom groupRoom
		where (groupRoom.lastActivityAt is not null and groupRoom.lastActivityAt < :cutoff)
			or (groupRoom.lastActivityAt is null and groupRoom.createdAt < :cutoff)
		""")
	List<GroupRoom> findInactiveBefore(@Param("cutoff") LocalDateTime cutoff);
}
