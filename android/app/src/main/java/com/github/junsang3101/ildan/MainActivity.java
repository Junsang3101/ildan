package com.github.junsang3101.ildan;

import android.os.Bundle;
import android.util.Log;

import androidx.activity.EdgeToEdge;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.kakao.sdk.common.util.Utility;
import com.kakao.vectormap.KakaoMap;
import com.kakao.vectormap.KakaoMapReadyCallback;
import com.kakao.vectormap.MapLifeCycleCallback;
import com.kakao.vectormap.MapView;

public class MainActivity extends AppCompatActivity {

    private MapView mapView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String keyHash = Utility.INSTANCE.getKeyHash(this);
        Log.d("REAL_KEY_HASH", "진짜 키 해시: " + keyHash);
        EdgeToEdge.enable(this);
        setContentView(R.layout.activity_main);

        // 시스템 상단바/하단바 여백 처리
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main), (v, insets) -> {
            Insets systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom);
            return insets;
        });

        // 1. 레이아웃의 MapView 불러오기
        mapView = findViewById(R.id.map_view);

        // 2. 지도 시작하기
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
            public void onMapReady(@NonNull KakaoMap kakaoMap) {
                // 지도가 화면에 정상적으로 켜졌을 때 실행
            }
        });
    }
}