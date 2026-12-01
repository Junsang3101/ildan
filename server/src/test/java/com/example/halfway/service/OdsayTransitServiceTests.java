package com.example.halfway.service;

import com.example.halfway.api.ApiDtos.TransitMapLineResponse;
import com.example.halfway.api.ApiDtos.TransitCoordinateResponse;
import com.example.halfway.api.ApiDtos.TransitStopResponse;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OdsayTransitServiceTests {
	private final JsonMapper jsonMapper = JsonMapper.builder().build();

	@Test
	void reportsMissingApiKeyWithoutCallingProvider() {
		OdsayTransitService service = new OdsayTransitService("", new OsmTransitGeometryService());

		assertThatThrownBy(() -> service.routes(37.5665, 126.978, 37.4979, 127.0276))
			.isInstanceOfSatisfying(ApiException.class, exception ->
				assertThat(exception.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
	}

	@Test
	void summarizesUnrecognizedOdsayErrorFieldsWithoutExposingSecrets() throws Exception {
		JsonNode response = jsonMapper.readTree("""
			{
			  "error": {
			    "errorCode": "AUTH_FAILED",
			    "error_description": "apiKey: \\\"short-secret\\\" Bearer abc123",
			    "requestId": "req-42"
			  },
			  "trace": "ignored"
			}
			""");

		String summary = OdsayTransitService.summarizeErrorResponse(response);

		assertThat(summary)
			.contains("rootFields=[error, trace]")
			.contains("errorType=object")
			.contains("errorFields=[errorCode, error_description, requestId]")
			.contains("code=AUTH_FAILED")
			.contains("[REDACTED]")
			.doesNotContain("short-secret", "abc123");
	}

	@Test
	void strictlyEncodesOdsayApiKeyQueryParameter() {
		String apiKey = "first+part/second==&third%";
		URI uri = OdsayTransitService.withApiKey(
			UriComponentsBuilder.fromUriString("https://api.odsay.com/v1/api/searchPubTransPathT"),
			apiKey);

		assertThat(uri.getRawQuery()).contains("apiKey=first%2Bpart%2Fsecond%3D%3D%26third%25");
		assertThat(URLDecoder.decode(uri.getRawQuery().substring("apiKey=".length()),
			StandardCharsets.UTF_8)).isEqualTo(apiKey);
	}

	@Test
	void extractsCodeAndMessageFromOdsayErrorArray() throws Exception {
		JsonNode response = jsonMapper.readTree("""
			{
			  "error": [
			    {
			      "errorCode": "AUTH_FAILED",
			      "errorMessage": "Invalid apiKey: hidden-value",
			      "requestId": "req-42"
			    }
			  ]
			}
			""");

		String summary = OdsayTransitService.summarizeErrorResponse(response);

		assertThat(summary)
			.contains("errorType=array")
			.contains("errorItems=[{object, fields=[errorCode, errorMessage, requestId], code=AUTH_FAILED")
			.contains("message=Invalid apiKey: [REDACTED]")
			.doesNotContain("hidden-value");
	}

	@Test
	void findsConnectedOsmRailwayGeometryBetweenTrainStations() throws Exception {
		JsonNode osmResponse = jsonMapper.readTree("""
			{"elements":[
			  {"type":"way","nodes":[1,2],"geometry":[
			    {"lat":36.6,"lon":127.3},{"lat":36.61,"lon":127.31}
			  ]},
			  {"type":"way","nodes":[2,3],"geometry":[
			    {"lat":36.61,"lon":127.31},{"lat":36.62,"lon":127.32}
			  ]}
			]}
			""");

		var lines = OsmTransitGeometryService.findRouteLine(osmResponse,
			new TransitCoordinateResponse(36.6, 127.3),
			new TransitCoordinateResponse(36.62, 127.32), "기차");

		assertThat(lines).hasSize(1);
		assertThat(lines.get(0).mode()).isEqualTo("기차");
		assertThat(lines.get(0).approximate()).isTrue();
		assertThat(lines.get(0).points()).containsExactly(
			new TransitCoordinateResponse(36.6, 127.3),
			new TransitCoordinateResponse(36.61, 127.31),
			new TransitCoordinateResponse(36.62, 127.32));
	}

	@Test
	void labelsOsmIntercityBusGeometryAsApproximate() throws Exception {
		JsonNode osmResponse = jsonMapper.readTree("""
			{"elements":[
			  {"type":"way","nodes":[1,2],"geometry":[
			    {"lat":36.6,"lon":127.3},{"lat":36.61,"lon":127.31}
			  ]},
			  {"type":"way","nodes":[2,3],"geometry":[
			    {"lat":36.61,"lon":127.31},{"lat":36.62,"lon":127.32}
			  ]}
			]}
			""");

		var lines = OsmTransitGeometryService.findRouteLine(osmResponse,
			new TransitCoordinateResponse(36.6, 127.3),
			new TransitCoordinateResponse(36.62, 127.32), "시외버스");

		assertThat(lines).hasSize(1);
		assertThat(lines.get(0).mode()).isEqualTo("시외버스");
		assertThat(lines.get(0).approximate()).isTrue();
	}

	@Test
	void returnsNoRailLineWhenOsmRailwaysDoNotConnectTheStations() throws Exception {
		JsonNode osmResponse = jsonMapper.readTree("""
			{"elements":[
			  {"type":"way","nodes":[1,2],"geometry":[
			    {"lat":36.6,"lon":127.3},{"lat":36.61,"lon":127.31}
			  ]}
			]}
			""");

		var lines = OsmTransitGeometryService.findRouteLine(osmResponse,
			new TransitCoordinateResponse(36.6, 127.3),
			new TransitCoordinateResponse(37.0, 128.0), "시외버스");

		assertThat(lines).isEmpty();
	}

	@Test
	void convertsLaneOffsetsAndWalkingSegmentsIntoMapLines() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":3},
			  {"trafficType":2,"startX":126.99,"startY":37.5,"endX":127.0,"endY":37.51},
			  {"trafficType":3}
			]}
			""");
		JsonNode laneResponse = jsonMapper.readTree("""
			{"result":{"lane":{"class":1,"section":{"graphPos":[{"x":0.001,"y":0.002},{"x":0.003,"y":0.004}]}}}}
			""");

		assertThat(OdsayTransitService.toLaneMapObject("1071:1:24:34")).isEqualTo("0:0@1071:1:24:34");
		var lines = OdsayTransitService.parseMapLines(path, laneResponse, 127, 37,
			37.49, 126.98, 37.52, 127.02);

		assertThat(lines).hasSize(3);
		assertThat(lines.get(0).mode()).isEqualTo("버스");
		assertThat(lines.get(0).walking()).isFalse();
		assertThat(lines.get(0).approximate()).isFalse();
		assertThat(lines.get(0).points()).containsExactly(
			new TransitCoordinateResponse(37.002, 127.001),
			new TransitCoordinateResponse(37.004, 127.003));
		assertThat(lines.get(1).mode()).isEqualTo("도보");
		assertThat(lines.get(1).walking()).isTrue();
		assertThat(lines.get(1).points()).containsExactly(
			new TransitCoordinateResponse(37.49, 126.98),
			new TransitCoordinateResponse(37.5, 126.99));
		assertThat(lines.get(2).points()).containsExactly(
			new TransitCoordinateResponse(37.51, 127.0),
			new TransitCoordinateResponse(37.52, 127.02));
	}

	@Test
	void splitsCombinedTransferMapObjectsIntoIndividualLaneRequests() {
		assertThat(OdsayTransitService.toLaneMapObjects("1071:1:24:34@1072:2:26:37"))
			.containsExactly("0:0@1071:1:24:34", "0:0@1072:2:26:37");
		assertThat(OdsayTransitService.toLaneMapObjects("127.4:36.3@1071:1:24:34"))
			.containsExactly("127.4:36.3@1071:1:24:34");
	}

	@Test
	void connectsWalkingTransferUsingAdjacentTransitStops() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2,"endX":126.99,"endY":37.5},
			  {"trafficType":3},
			  {"trafficType":1,"startX":127.0,"startY":37.51}
			]}
			""");

		var lines = OdsayTransitService.parseMapLines(path, null, 0, 0,
			37.4, 126.8, 37.8, 127.2);

		assertThat(lines).containsExactly(new TransitMapLineResponse("도보", true, false, List.of(
			new TransitCoordinateResponse(37.5, 126.99),
			new TransitCoordinateResponse(37.51, 127.0))));
	}

	@Test
	void skipsTransferWalkingLineWhenAdjacentStopCoordinatesAreMissing() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2,"endX":126.99,"endY":37.5},
			  {"trafficType":3},
			  {"trafficType":1}
			]}
			""");

		var lines = OdsayTransitService.parseMapLines(path, null, 0, 0,
			37.4, 126.8, 37.8, 127.2);

		assertThat(lines).isEmpty();
	}

	@Test
	void marksBoardingAndTransferStopsOnMap() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2,"startName":"버스 시작","startX":126.98,"startY":37.49,
			   "endName":"환승 하차","endX":127.0,"endY":37.51,
			   "passStopList":{"stations":[{"stationName":"중간 정류장","x":126.99,"y":37.5}]}},
			  {"trafficType":3},
			  {"trafficType":1,"startName":"환승 승차","startX":127.01,"startY":37.52,
			   "endName":"지하철 끝","endX":127.03,"endY":37.54,
			   "passStopList":{"stations":[{"stationName":"지하철 중간역","x":127.02,"y":37.53}]}}
			]}
			""");

		assertThat(OdsayTransitService.mapStops(path)).containsExactly(
			new TransitStopResponse("버스 시작", 37.49, 126.98, false),
			new TransitStopResponse("중간 정류장", 37.5, 126.99, false),
			new TransitStopResponse("환승 하차", 37.51, 127.0, true),
			new TransitStopResponse("환승 승차", 37.52, 127.01, true),
			new TransitStopResponse("지하철 중간역", 37.53, 127.02, false),
			new TransitStopResponse("지하철 끝", 37.54, 127.03, false));
	}

	@Test
	void connectsConsecutiveTransitLegsWithDashedWalkingLine() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2,"endX":126.99,"endY":37.5},
			  {"trafficType":1,"startX":127.0,"startY":37.51}
			]}
			""");

		var lines = OdsayTransitService.parseMapLines(path, null, 0, 0,
			37.4, 126.8, 37.8, 127.2);

		assertThat(lines).containsExactly(new TransitMapLineResponse("도보", true, false, List.of(
			new TransitCoordinateResponse(37.5, 126.99),
			new TransitCoordinateResponse(37.51, 127.0))));
	}

	@Test
	void usesWalkingSegmentCoordinatesWhenAdjacentTransitStopsAreMissing() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2},
			  {"trafficType":3,"startX":126.99,"startY":37.5,"endX":127.0,"endY":37.51},
			  {"trafficType":1}
			]}
			""");

		var lines = OdsayTransitService.parseMapLines(path, null, 0, 0,
			37.4, 126.8, 37.8, 127.2);

		assertThat(lines).containsExactly(new TransitMapLineResponse("도보", true, false, List.of(
			new TransitCoordinateResponse(37.5, 126.99),
			new TransitCoordinateResponse(37.51, 127.0))));
	}

	@Test
	void countsTransfersAcrossAllTransitModesAndIgnoresWalking() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"subPath":[
			  {"trafficType":2},
			  {"trafficType":3},
			  {"trafficType":4},
			  {"trafficType":6}
			]}
			""");

		assertThat(OdsayTransitService.transferCount(path)).isEqualTo(2);
	}

	@Test
	void fallsBackToOdsayTransferCountWhenLegDetailsAreMissing() throws Exception {
		JsonNode path = jsonMapper.readTree("""
			{"info":{"transitCount":4}}
			""");

		assertThat(OdsayTransitService.transferCount(path)).isEqualTo(3);
	}
}
