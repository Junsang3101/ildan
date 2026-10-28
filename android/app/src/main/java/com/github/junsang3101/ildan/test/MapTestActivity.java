package com.github.junsang3101.ildan.test;

import android.os.Bundle;
import android.util.Log;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;

import com.github.junsang3101.ildan.R;
import com.github.junsang3101.ildan.map.KakaoNaviApiService;
import com.github.junsang3101.ildan.map.KakaoNaviResponse;
import com.github.junsang3101.ildan.map.LocationPoint;
import com.github.junsang3101.ildan.map.MapRouteHelper;

import com.kakao.vectormap.KakaoMap;
import com.kakao.vectormap.KakaoMapReadyCallback;
import com.kakao.vectormap.MapLifeCycleCallback;
import com.kakao.vectormap.MapView;

import java.util.List;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

public class MapTestActivity extends AppCompatActivity {

    private MapView mapView;
    private KakaoMap kakaoMap;

    // 카카오 디벨로퍼스에서 발급받은 REST API 키 (KakaoAK 붙여서 사용)
    private static final String REST_API_KEY = "KakaoAK 본인의_REST_API_KEY를_넣으세요";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_map_test); // 지도가 들어있는 xml 레이아웃

        mapView = findViewById(R.id.map_view);

        // 1. 카카오 맵 초기화 요청
        mapView.start(new MapLifeCycleCallback() {
            @Override
            public void onMapDestroy() {
                // 지도 객체가 해제될 때 실행
            }

            @Override
            public void onMapError(Exception error) {
                // 지도 로딩 중 에러 발생 시 실행
            }
        }, new KakaoMapReadyCallback() {
            @Override
            public void onMapReady(@NonNull KakaoMap map) {
                // 지도가 준비 완료되면 실행되는 시점
                kakaoMap = map;

                // 2. 준비가 끝났으니 테스트 길찾기 실행!
                requestAndDrawRoute();
            }
        });
    }

    /**
     * 출발지/목적지 설정 -> 서버에 API 요청 -> 지도에 선 그리기 조립 메서드
     */
    private void requestAndDrawRoute() {
        // [1단계] 출발지와 목적지 준비 (LocationPoint 객체 사용)
        // 예시: 출발지(강남역), 목적지(고속버스터미널)
        LocationPoint startPoint = new LocationPoint("강남역", 37.4979, 127.0276);
        LocationPoint destPoint = new LocationPoint("고속버스터미널", 37.5045, 127.0035);

        // 카카오모빌리티 API 규격: "경도,위도" (Longitude,Latitude) 순서로 변환
        String originStr = startPoint.getLongtitude() + "," + startPoint.getLatitude();
        String destStr = destPoint.getLongtitude() + "," + destPoint.getLatitude();

        // [2단계] Retrofit 빌더 설정 (KakaoNaviApiService 인터페이스 연결)
        Retrofit retrofit = new Retrofit.Builder()
                .baseUrl("https://apis-navi.kakaomobility.com/")
                .addConverterFactory(GsonConverterFactory.create()) // JSON -> 자바 객체 변환기 (KakaoNaviResponse 연결)
                .build();

        KakaoNaviApiService apiService = retrofit.create(KakaoNaviApiService.class);

        // [3단계] 카카오 서버로 비동기 요청 전송
        apiService.getDirections(REST_API_KEY, originStr, destStr)
                .enqueue(new Callback<>() {
                    @Override
                    public void onResponse(@NonNull Call<KakaoNaviResponse> call, @NonNull Response<KakaoNaviResponse> response) {
                        if (response.isSuccessful() && response.body() != null) {
                            KakaoNaviResponse naviData = response.body();

                            // 안전 검사: 응답 안에 경로 데이터가 존재하는지 확인
                            if (!naviData.getRoutes().isEmpty() &&
                                    !naviData.getRoutes().get(0).getSections().isEmpty()) {

                                // [4단계] 응답 결과에서 도로(Road) 데이터 리스트만 쏙 끄집어내기
                                List<KakaoNaviResponse.Road> roadList =
                                        naviData.getRoutes().get(0).getSections().get(0).getRoads();

                                // [5단계] 화가(MapRouteHelper)를 불러서 지도에 파란선 긋기!
                                MapRouteHelper.drawRoute(kakaoMap, roadList);

                                // 요약 정보 확인용 로그 (거리, 소요시간)
                                int distanceMeter = naviData.getRoutes().get(0).getSummary().getDistance();
                                int durationSec = naviData.getRoutes().get(0).getSummary().getDuration();
                                Toast.makeText(MapTestActivity.this,
                                        "거리: " + (distanceMeter / 1000.0) + "km, 소요시간: " + (durationSec / 60) + "분",
                                        Toast.LENGTH_LONG).show();
                            }
                        } else {
                            Log.e("MapTestActivity", "API 요청 실패 코드: " + response.code());
                        }
                    }

                    @Override
                    public void onFailure(@NonNull Call<KakaoNaviResponse> call, @NonNull Throwable t) {
                        Log.e("MapTestActivity", "네트워크 통신 에러: " + t.getMessage());
                    }
                });
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (mapView != null) mapView.resume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (mapView != null) mapView.pause();
    }
}