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

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.containsString;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
}
