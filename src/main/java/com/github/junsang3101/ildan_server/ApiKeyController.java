package com.github.junsang3101.ildan_server.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ApiKeyController {

    @Value("${kakao.api.key}") // 설정 파일에서 앱 키를 읽어옵니다.
    private String kakaoApiKey;

    @GetMapping("/api/kakao-key") // 클라이언트가 요청할 엔드포인트
    public String getKakaoApiKey() {
        return kakaoApiKey; // 앱 키를 반환
    }
}