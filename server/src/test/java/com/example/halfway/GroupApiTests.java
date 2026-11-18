package com.example.halfway;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class GroupApiTests {
	@Autowired
	private WebApplicationContext context;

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
	void returnsBadRequestForInvalidGroupRequest() throws Exception {
		mockMvc.perform(post("/api/v1/groups")
				.contentType("application/json")
				.content("{\"name\":\"\",\"nickname\":\"지민\"}"))
			.andExpect(status().isBadRequest())
			.andExpect(content().string(containsString("name")));
	}
}
