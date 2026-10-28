package com.github.junsang3101.ildan.map;

import com.google.gson.annotations.SerializedName;
import java.util.List;

public class KakaoNaviResponse {
    @SerializedName("routes")
    private List<Route> routes; // 전체 경로 목록

    public List<Route> getRoutes() { return routes; }

    // 1단계 내부 상자: 경로 하나
    public static class Route {
        @SerializedName("summary")
        private RouteSummary summary; // 거리, 시간 요약 정보

        @SerializedName("sections")
        private List<Section> sections; // 상세 구간 목록

        public RouteSummary getSummary() { return summary; }
        public List<Section> getSections() { return sections; }
    }

    // 요약 정보 상자 (거리, 시간)
    public static class RouteSummary {
        @SerializedName("distance") private int distance; // 미터(m) 단위
        @SerializedName("duration") private int duration; // 초(s) 단위

        public int getDistance() { return distance; }
        public int getDuration() { return duration; }
    }

    // 2단계 내부 상자: 구간
    public static class Section {
        @SerializedName("roads")
        private List<Road> roads; // 도로 목록

        public List<Road> getRoads() { return roads; }
    }

    // 도로 상자 (실제 선을 그릴 좌표 배열 포함)
    public static class Road {
        @SerializedName("vertexes")
        private List<Double> vertexes; // [경도1, 위도1, 경도2, 위도2, ...] 형태의 좌표 리스트

        public List<Double> getVertexes() { return vertexes; }
    }
}