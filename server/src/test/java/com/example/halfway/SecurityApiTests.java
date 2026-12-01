package com.example.halfway;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.containsString;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.cors.allowed-origins=https://meet.example")
class SecurityApiTests {
	@Autowired
	private WebApplicationContext context;

	@Autowired
	private FilterChainProxy springSecurityFilterChain;

	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.webAppContextSetup(context)
			.addFilters(springSecurityFilterChain)
			.build();
	}

	@Test
	void requiresCsrfTokenForGroupCreation() throws Exception {
		String requestBody = "{\"name\":\"CSRF 보호\",\"nickname\":\"게스트\"}";
		mockMvc.perform(post("/api/v1/groups")
				.contentType("application/json")
				.content(requestBody))
			.andExpect(status().isForbidden());

		MvcResult csrfResult = mockMvc.perform(get("/api/v1/auth/csrf"))
			.andExpect(status().isOk())
			.andReturn();
		Matcher tokenMatcher = Pattern.compile("\"token\":\"([^\"]+)\"")
			.matcher(csrfResult.getResponse().getContentAsString());
		assertThat(tokenMatcher.find()).isTrue();
		String token = tokenMatcher.group(1);
		Cookie csrfCookie = csrfResult.getResponse().getCookie("XSRF-TOKEN");

		assertThat(token).isNotBlank();
		assertThat(csrfCookie).isNotNull();
		mockMvc.perform(post("/api/v1/groups")
				.cookie(csrfCookie)
				.header("X-XSRF-TOKEN", token)
				.contentType("application/json")
				.content(requestBody))
			.andExpect(status().isCreated());
	}

	@Test
	void startsGoogleAuthorizationWithProviderRedirect() throws Exception {
		mockMvc.perform(get("/oauth2/authorization/google"))
			.andExpect(status().is3xxRedirection())
			.andExpect(header().string("Location", containsString("accounts.google.com")));
	}

	@Test
	void allowsConfiguredFrontendOriginWithCredentials() throws Exception {
		mockMvc.perform(get("/api/v1/auth/me").header("Origin", "https://meet.example"))
			.andExpect(status().isNoContent())
			.andExpect(header().string("Access-Control-Allow-Origin", "https://meet.example"))
			.andExpect(header().string("Access-Control-Allow-Credentials", "true"));
	}

	@Test
	void includesCorsHeadersOnLogoutResponse() throws Exception {
		MvcResult csrfResult = mockMvc.perform(get("/api/v1/auth/csrf")
				.header("Origin", "https://meet.example"))
			.andExpect(status().isOk())
			.andReturn();
		Matcher tokenMatcher = Pattern.compile("\"token\":\"([^\"]+)\"")
			.matcher(csrfResult.getResponse().getContentAsString());
		assertThat(tokenMatcher.find()).isTrue();
		String token = tokenMatcher.group(1);
		Cookie csrfCookie = csrfResult.getResponse().getCookie("XSRF-TOKEN");
		assertThat(csrfCookie).isNotNull();

		mockMvc.perform(post("/api/v1/auth/logout")
				.header("Origin", "https://meet.example")
				.cookie(csrfCookie)
				.header("X-XSRF-TOKEN", token))
			.andExpect(status().isNoContent())
			.andExpect(header().string("Access-Control-Allow-Origin", "https://meet.example"))
			.andExpect(header().string("Access-Control-Allow-Credentials", "true"));
	}

	@Test
	void includesCorsHeadersOnSecurityErrorResponses() throws Exception {
		mockMvc.perform(post("/api/v1/groups")
				.header("Origin", "https://meet.example")
				.contentType("application/json")
				.content("{}"))
			.andExpect(status().isForbidden())
			.andExpect(header().string("Access-Control-Allow-Origin", "https://meet.example"))
			.andExpect(header().string("Access-Control-Allow-Credentials", "true"));
	}

	@Test
	void allowsCorsPreflightForEveryApiEndpoint() throws Exception {
		List<Map.Entry<String, String>> endpoints = List.of(
			Map.entry("/api/v1/groups", "GET"),
			Map.entry("/api/v1/groups", "POST"),
			Map.entry("/api/v1/groups/1", "GET"),
			Map.entry("/api/v1/groups/join", "POST"),
			Map.entry("/api/v1/groups/1/presence", "POST"),
			Map.entry("/api/v1/groups/1/members/me/start-location", "PATCH"),
			Map.entry("/api/v1/groups/1/members/me/shared-location", "PUT"),
			Map.entry("/api/v1/groups/1/members/me/shared-location", "DELETE"),
			Map.entry("/api/v1/groups/1/shared-locations", "GET"),
			Map.entry("/api/v1/groups/1/recommendations", "GET"),
			Map.entry("/api/v1/groups/1/transit-routes", "GET"),
			Map.entry("/api/v1/groups/1/meeting", "PUT"),
			Map.entry("/api/v1/groups/1", "DELETE"),
			Map.entry("/api/v1/meetings", "GET"),
			Map.entry("/api/v1/places", "GET"),
			Map.entry("/api/v1/healthz", "GET"),
			Map.entry("/api/v1/auth/config", "GET"),
			Map.entry("/api/v1/auth/csrf", "GET"),
			Map.entry("/api/v1/auth/me", "GET"),
			Map.entry("/api/v1/auth/logout", "POST")
		);

		for (Map.Entry<String, String> endpoint : endpoints) {
			MvcResult result = mockMvc.perform(options(endpoint.getKey())
					.header("Origin", "https://meet.example")
					.header("Access-Control-Request-Method", endpoint.getValue())
					.header("Access-Control-Request-Headers", "content-type,x-guest-token,x-xsrf-token"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", "https://meet.example"))
				.andExpect(header().string("Access-Control-Allow-Credentials", "true"))
				.andReturn();

			String allowedHeaders = result.getResponse().getHeader("Access-Control-Allow-Headers");
			assertThat(allowedHeaders)
				.containsIgnoringCase("content-type")
				.containsIgnoringCase("x-guest-token")
				.containsIgnoringCase("x-xsrf-token");
		}
	}
}
