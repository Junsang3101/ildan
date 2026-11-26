package com.example.halfway.repository;

import com.example.halfway.domain.StartingLocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StartingLocationRepository extends JpaRepository<StartingLocation, Long> {
	Optional<StartingLocation> findByMemberId(Long memberId);

	List<StartingLocation> findAllByMemberIdIn(Collection<Long> memberIds);

	void deleteAllByMemberIdIn(Collection<Long> memberIds);
}
