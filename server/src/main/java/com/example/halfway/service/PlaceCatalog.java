package com.example.halfway.service;

import com.example.halfway.api.ApiDtos.PlaceResponse;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class PlaceCatalog {
	private final List<PlaceResponse> places = List.of(
		place("홍대입구역", 37.557, 126.925), place("합정역", 37.550, 126.914),
		place("서울역", 37.555, 126.971), place("용산역", 37.530, 126.965),
		place("강남역", 37.498, 127.028), place("잠실역", 37.513, 127.101),
		place("수원역", 37.266, 127.001), place("광명역", 37.417, 126.884),
		place("안양역", 37.402, 126.922), place("금정역", 37.372, 126.943),
		place("인천역", 37.476, 126.616), place("부평역", 37.489, 126.724),
		place("천안역", 36.810, 127.147), place("천안아산역", 36.794, 127.104),
		place("오송역", 36.621, 127.327), place("대전역", 36.332, 127.435),
		place("서대전역", 36.323, 127.404), place("유성온천역", 36.354, 127.341),
		place("정부청사역", 36.358, 127.381), place("둔산동", 36.354, 127.386),
		place("세종시청", 36.480, 127.289), place("청주역", 36.642, 127.392),
		place("동대구역", 35.879, 128.628), place("대구역", 35.876, 128.596),
		place("부산역", 35.115, 129.042), place("서면역", 35.158, 129.059),
		place("해운대역", 35.164, 129.158), place("광주송정역", 35.137, 126.791),
		place("전주역", 35.849, 127.162), place("익산역", 35.941, 126.946)
	);
	private final Map<String, PlaceResponse> byId = places.stream()
		.collect(Collectors.toUnmodifiableMap(PlaceResponse::id, Function.identity()));

	public List<PlaceResponse> search(String query) {
		if (query == null || query.isBlank()) {
			return places;
		}
		String normalized = query.trim().toLowerCase(Locale.ROOT);
		return places.stream()
			.filter(place -> place.name().toLowerCase(Locale.ROOT).contains(normalized))
			.toList();
	}

	public PlaceResponse require(String id) {
		PlaceResponse place = byId.get(id);
		if (place == null) {
			throw new ApiException(org.springframework.http.HttpStatus.NOT_FOUND, "장소를 찾을 수 없습니다.");
		}
		return place;
	}

	public PlaceResponse custom(String name, Double latitude, Double longitude) {
		if (name == null || name.isBlank() || latitude == null || longitude == null
			|| latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
			throw new ApiException(org.springframework.http.HttpStatus.BAD_REQUEST,
				"장소 이름과 유효한 위도·경도를 입력해 주세요.");
		}
		return new PlaceResponse("custom", name.trim(), latitude, longitude);
	}

	private static PlaceResponse place(String name, double latitude, double longitude) {
		return new PlaceResponse(name, name, latitude, longitude);
	}
}
