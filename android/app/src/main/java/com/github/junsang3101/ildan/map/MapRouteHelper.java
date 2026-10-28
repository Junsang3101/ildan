package com.github.junsang3101.ildan.map;

import android.graphics.Color;
import com.kakao.vectormap.KakaoMap;
import com.kakao.vectormap.LatLng;
import com.kakao.vectormap.route.RouteLineManager;
import com.kakao.vectormap.route.RouteLineLayer;
import com.kakao.vectormap.route.RouteLineSegment;
import com.kakao.vectormap.route.RouteLineOptions;
import com.kakao.vectormap.route.RouteLineStyle;
import java.util.ArrayList;
import java.util.List;

public class MapRouteHelper {

    // 서버에서 받은 도로 리스트를 지도에 그려주는 메서드
    public static void drawRoute(KakaoMap kakaoMap, List<KakaoNaviResponse.Road> roadList) {
        if (kakaoMap == null || roadList == null) return;

        List<LatLng> polylinePoints = new ArrayList<>();

        // 1. 카카오 서버가 준 vertexes 좌표 배열을 카카오 맵 전용 좌표(LatLng)로 변환
        for (KakaoNaviResponse.Road road : roadList) {
            List<Double> vertexes = road.getVertexes();
            if (vertexes != null) {
                // 카카오모빌리티는 [경도, 위도, 경도, 위도...] 순서로 2개씩 데이터를 줍니다.
                for (int i = 0; i < vertexes.size(); i += 2) {
                    double lng = vertexes.get(i);     // 짝수 번째: 경도(Longitude)
                    double lat = vertexes.get(i + 1); // 홀수 번째: 위도(Latitude)

                    // 카카오 맵 SDK는 (위도, 경도) 순서로 받으므로 순서를 맞춰서 추가합니다.
                    polylinePoints.add(LatLng.from(lat, lng));
                }
            }
        }

        // 2. 선의 스타일 설정 (색상: 파란색, 두께: 15f)
        RouteLineStyle lineStyle = RouteLineStyle.from(15f, Color.BLUE);

        // 3. 카카오 맵에 선 렌더링 요청
        RouteLineManager routeLineManager = kakaoMap.getRouteLineManager();
        if (routeLineManager != null) {
            RouteLineLayer layer = routeLineManager.getLayer();
            if (layer != null) {
                RouteLineSegment segment = RouteLineSegment.from(polylinePoints, lineStyle);
                RouteLineOptions options = RouteLineOptions.from(segment);

                // 지도 위에 선 최종 추가!
                layer.addRouteLine(options);
            }
        }
    }
}