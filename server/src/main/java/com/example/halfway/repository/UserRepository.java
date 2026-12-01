package com.example.halfway.repository;

import com.example.halfway.domain.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {
	Optional<AppUser> findByGoogleSubject(String googleSubject);

	Optional<AppUser> findByGuestTokenHash(String guestTokenHash);

	@Modifying
	@Transactional
	@Query("""
		delete from AppUser appUser
		where not exists (select member.id from GroupMember member where member.userId = appUser.id)
			and not exists (select groupRoom.id from GroupRoom groupRoom where groupRoom.hostUserId = appUser.id)
			and appUser.googleSubject is null
		""")
	int deleteOrphanedUsers();
}
