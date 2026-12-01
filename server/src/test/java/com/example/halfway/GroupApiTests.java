package com.example.halfway;

import com.example.halfway.api.ApiDtos.ConfirmMeetingRequest;
import com.example.halfway.api.ApiDtos.CreateGroupRequest;
import com.example.halfway.api.ApiDtos.GroupResponse;
import com.example.halfway.api.ApiDtos.JoinGroupRequest;
import com.example.halfway.service.GroupService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class GroupApiTests {
	@Autowired
	private WebApplicationContext context;

	@Autowired
	private GroupService groupService;

	@Autowired
	private FilterChainProxy springSecurityFilterChain;

	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
	}

	@Test
	void exposesHealthAndPlaceSearchEndpoints() throws Exception {
		mockMvc.perform(get("/api/v1/healthz"))
			.andExpect(status().isOk())
			.andExpect(content().string("ok"));

		mockMvc.perform(get("/api/v1/places").param("query", "서울"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("서울역")));
	}

	@Test
	void allowsGuestTokenHeaderForCorsRequests() throws Exception {
		MockMvc securityMockMvc = MockMvcBuilders.webAppContextSetup(context)
			.addFilters(springSecurityFilterChain)
			.build();

		securityMockMvc.perform(options("/api/v1/groups")
				.header("Origin", "http://localhost:8443")
				.header("Access-Control-Request-Method", "GET")
				.header("Access-Control-Request-Headers", "X-Guest-Token"))
			.andExpect(status().isOk())
			.andExpect(header().string("Access-Control-Allow-Headers", containsString("X-Guest-Token")));
	}

	@Test
	void exposesGoogleLoginConfigurationAndGuestSessionState() throws Exception {
		mockMvc.perform(get("/api/v1/auth/config"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("\"enabled\"")));

		mockMvc.perform(get("/api/v1/auth/me"))
			.andExpect(status().isNoContent());
	}

	@Test
	void redirectsRootToFrontend() throws Exception {
		mockMvc.perform(get("/"))
			.andExpect(status().is3xxRedirection())
			.andExpect(redirectedUrl("http://localhost:8443"));
	}

	@Test
	void returnsBadRequestForInvalidGroupRequest() throws Exception {
		mockMvc.perform(post("/api/v1/groups")
				.contentType("application/json")
				.content("{\"name\":\"\",\"nickname\":\"지민\"}"))
			.andExpect(status().isBadRequest())
			.andExpect(content().string(containsString("name")));
	}

	@Test
	void acceptsPresenceHeartbeatFromGroupMember() throws Exception {
		GroupResponse group = groupService.create(new CreateGroupRequest("접속 확인", "지민"));

		mockMvc.perform(post("/api/v1/groups/{groupId}/presence", group.id())
				.header("X-Guest-Token", group.guestAccessToken()))
			.andExpect(status().isNoContent());
	}

	@Test
	void onlyVerifiedGroupParticipantsCanReadGroupData() throws Exception {
		GroupResponse group = groupService.create(new CreateGroupRequest("비공개 그룹", "지민"));

		mockMvc.perform(get("/api/v1/groups"))
			.andExpect(status().isOk())
			.andExpect(content().string("[]"));

		mockMvc.perform(get("/api/v1/groups")
				.header("X-Guest-Token", group.guestAccessToken()))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("비공개 그룹")));

		mockMvc.perform(get("/api/v1/groups/{groupId}", group.id())
				.header("X-User-Id", group.currentUserId()))
			.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/api/v1/groups/{groupId}/recommendations", group.id()))
			.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/api/v1/groups/{groupId}/transit-routes", group.id())
				.param("latitude", "37.5665")
				.param("longitude", "126.978"))
			.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/api/v1/groups/{groupId}", group.id())
				.header("X-Guest-Token", group.guestAccessToken()))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString(group.inviteCode())))
			.andExpect(content().string(not(containsString(group.guestAccessToken()))));
	}

	@Test
	void anonymousMeetingListDoesNotExposeSavedMeetings() throws Exception {
		GroupResponse group = groupService.create(new CreateGroupRequest("약속 비공개", "지민"));
		groupService.confirmMeeting(group.id(), group.currentUserId(),
			new ConfirmMeetingRequest("서울역", null, null, null, LocalDate.now()));

		mockMvc.perform(get("/api/v1/meetings"))
			.andExpect(status().isOk())
			.andExpect(content().string("[]"));

		mockMvc.perform(get("/api/v1/meetings")
				.header("X-Guest-Token", group.guestAccessToken()))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("약속 비공개")));
	}

	@Test
	void guestCredentialsCannotReadAnotherGroupsData() throws Exception {
		GroupResponse first = groupService.create(new CreateGroupRequest("첫 그룹", "지민"));
		GroupResponse second = groupService.create(new CreateGroupRequest("다른 그룹", "재현"));

		mockMvc.perform(get("/api/v1/groups/{groupId}", second.id())
				.header("X-Guest-Token", first.guestAccessToken()))
			.andExpect(status().isForbidden());
	}

	@Test
	void memberCredentialCannotUseHostOnlyActions() throws Exception {
		GroupResponse host = groupService.create(new CreateGroupRequest("권한 분리", "지민"));
		GroupResponse member = groupService.join(
			new JoinGroupRequest(host.inviteCode(), "재현", "서울역"));

		mockMvc.perform(put("/api/v1/groups/{groupId}/meeting", host.id())
				.header("X-Guest-Token", member.guestAccessToken())
				.contentType("application/json")
				.content("{\"placeId\":\"서울역\"}"))
			.andExpect(status().isForbidden());

		mockMvc.perform(delete("/api/v1/groups/{groupId}", host.id())
				.header("X-Guest-Token", member.guestAccessToken()))
			.andExpect(status().isForbidden());
	}
}
