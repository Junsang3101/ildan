package com.example.halfway.repository;

import com.example.halfway.domain.ConfirmedMeeting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ConfirmedMeetingRepository extends JpaRepository<ConfirmedMeeting, Long> {
	Optional<ConfirmedMeeting> findByGroupId(Long groupId);

	List<ConfirmedMeeting> findAllByOrderByGroupId();

	List<ConfirmedMeeting> findAllByGroupIdInOrderByGroupId(Collection<Long> groupIds);

	void deleteByGroupId(Long groupId);
}
