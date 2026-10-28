package com.github.junsang3101.ildan.map;

import retrofit2.Call;
import retrofit2.http.GET;
import retrofit2.http.Header;
import retrofit2.http.Query;

public interface KakaoNaviApiService {

    // 카카오모빌리티 길찾기 API 주소 (베이스 URL 뒤에 붙는 엔드포인트)
    @GET("v1/directions")
    Call<KakaoNaviResponse> getDirections(
            @Header("Authorization") String apiKey, // 카카오 REST API 키 인증
            @Query("origin") String origin,         // 출발지 좌표 "경도,위도" (예: "127.027,37.497")
            @Query("destination") String destination // 목적지 좌표 "경도,위도"
    );
}