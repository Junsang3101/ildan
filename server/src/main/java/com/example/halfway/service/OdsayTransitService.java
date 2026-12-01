package com.example.halfway.service;

import com.example.halfway.api.ApiDtos.TransitLegResponse;
import com.example.halfway.api.ApiDtos.TransitCoordinateResponse;
import com.example.halfway.api.ApiDtos.TransitMapLineResponse;
import com.example.halfway.api.ApiDtos.TransitOptionResponse;
import com.example.halfway.api.ApiDtos.TransitStopResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

@Service
public class OdsayTransitService {
	private static final System.Logger LOGGER = System.getLogger(OdsayTransitService.class.getName());
	private static final String ROUTE_API = "https://api.odsay.com/v1/api/searchPubTransPathT";
	private static final String LOAD_LANE_API = "https://api.odsay.com/v1/api/loadLane";

	private final RestClient restClient = RestClient.create();
	private final String apiKey;
	private final OsmTransitGeometryService osmTransitGeometryService;

	public OdsayTransitService(
		@Value("${app.odsay.api-key:}") String apiKey,
		OsmTransitGeometryService osmTransitGeometryService
	) {
		this.apiKey = apiKey;
		this.osmTransitGeometryService = osmTransitGeometryService;
	}

	public List<TransitOptionResponse> routes(
		double startLatitude,
		double startLongitude,
		double endLatitude,
		double endLongitude
	) {
		if (apiKey.isBlank()) {
			throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ODSAY_API_KEY를 저장소 루트 .env에 설정해 주세요.");
		}

		URI uri = withApiKey(UriComponentsBuilder.fromUriString(ROUTE_API)
			.queryParam("SX", startLongitude)
			.queryParam("SY", startLatitude)
			.queryParam("EX", endLongitude)
			.queryParam("EY", endLatitude), apiKey);

		JsonNode response = requestOdsay(uri, "ODsay 대중교통 경로 조회 요청에 실패했습니다.");

		JsonNode result = response.get("result");
		if (result == null || result.isNull()) {
			JsonNode error = response.path("error");
			String code = text(error, "code");
			String message = text(error, "message");
			String detail = code.isBlank() ? message : code + (message.isBlank() ? "" : ": " + message);
			LOGGER.log(System.Logger.Level.WARNING,
				"ODsay route lookup returned an error response ({0}).",
				summarizeErrorResponse(response));
			throw new ApiException(HttpStatus.BAD_GATEWAY,
				detail.isBlank() ? "ODsay 대중교통 경로를 조회하지 못했습니다." : "ODsay 경로 조회 실패 - " + detail);
		}

		List<TransitOptionResponse> options = new ArrayList<>();
		JsonNode paths = result.path("path");
		if (paths.isArray()) {
			if (!paths.isEmpty()) {
				options.add(toOption(
					paths.get(0), true, startLatitude, startLongitude, endLatitude, endLongitude));
			}
		} else if (paths.isObject()) {
			options.add(toOption(paths, true, startLatitude, startLongitude, endLatitude, endLongitude));
		}
		return List.copyOf(options);
	}

	private TransitOptionResponse toOption(
		JsonNode path,
		boolean includeMapLines,
		double startLatitude,
		double startLongitude,
		double endLatitude,
		double endLongitude
	) {
		JsonNode info = path.path("info");
		int transferCount = transferCount(path);
		List<TransitLegResponse> legs = new ArrayList<>();
		JsonNode subPaths = path.path("subPath");
		if (subPaths.isArray()) {
			subPaths.forEach(subPath -> legs.add(toLeg(subPath)));
		}
		return new TransitOptionResponse(
			number(info, "totalTime"),
			info.path("payment").isMissingNode() ? number(info, "totalPayment") : number(info, "payment"),
			transferCount,
			number(info, "totalWalk"),
			legs,
			includeMapLines
				? mapLines(path, info, startLatitude, startLongitude, endLatitude, endLongitude)
				: List.of(),
			includeMapLines ? mapStops(path) : List.of()
		);
	}

	private List<TransitMapLineResponse> mapLines(
		JsonNode path,
		JsonNode info,
		double startLatitude,
		double startLongitude,
		double endLatitude,
		double endLongitude
	) {
		List<TransitMapLineResponse> lines = new ArrayList<>();
		for (String mapObject : toLaneMapObjects(text(info, "mapObj"))) {
			String[] baseCoordinates = mapObject.split("@", 2)[0].split(":");
			double baseLongitude = 0;
			double baseLatitude = 0;
			boolean validMapObject = false;
			if (baseCoordinates.length == 2) {
				try {
					baseLongitude = Double.parseDouble(baseCoordinates[0]);
					baseLatitude = Double.parseDouble(baseCoordinates[1]);
					validMapObject = Double.isFinite(baseLongitude) && Double.isFinite(baseLatitude)
						&& baseLongitude >= -180 && baseLongitude <= 180
						&& baseLatitude >= -90 && baseLatitude <= 90;
				} catch (NumberFormatException exception) {
					LOGGER.log(System.Logger.Level.WARNING, "ODsay returned an unsupported map coordinate format; skipping its map line.");
				}
			}
			if (!validMapObject) {
				LOGGER.log(System.Logger.Level.WARNING, "ODsay returned an unsupported map object; skipping its map line.");
			} else {
				URI uri = withApiKey(UriComponentsBuilder.fromUriString(LOAD_LANE_API)
					.queryParam("mapObject", mapObject), apiKey);
				try {
					JsonNode response = requestOdsay(uri, "ODsay 노선 좌표 조회 요청에 실패했습니다.");
					if (response.hasNonNull("result")) {
						lines.addAll(parseLaneMapLines(response, baseLongitude, baseLatitude));
					} else {
						LOGGER.log(System.Logger.Level.WARNING, "ODsay returned no map line geometry; keeping the transit directions.");
					}
				} catch (ApiException exception) {
					LOGGER.log(System.Logger.Level.WARNING, "ODsay map line lookup failed; keeping the transit directions.", exception);
				}
			}
		}

		lines.addAll(parseMapLines(
			path, null, 0, 0,
			startLatitude, startLongitude, endLatitude, endLongitude));
		lines.addAll(osmTransitGeometryService.routeLines(path));
		return List.copyOf(lines);
	}

	static List<TransitStopResponse> mapStops(JsonNode path) {
		List<JsonNode> subPaths = elements(path.path("subPath"));
		List<TransitStopResponse> stops = new ArrayList<>();
		for (int index = 0; index < subPaths.size(); index++) {
			JsonNode subPath = subPaths.get(index);
			if (!isTransit(subPath)) continue;

			boolean transferStart = false;
			for (int previous = index - 1; previous >= 0; previous--) {
				if (isTransit(subPaths.get(previous))) {
					transferStart = true;
					break;
				}
			}
			boolean transferEnd = false;
			for (int next = index + 1; next < subPaths.size(); next++) {
				if (isTransit(subPaths.get(next))) {
					transferEnd = true;
					break;
				}
			}

			addMapStop(stops, text(subPath, "startName"),
				coordinate(subPath, "startX", "startY", 0, 0), transferStart);
			JsonNode stations = subPath.path("passStopList").path("stations");
			for (JsonNode station : elements(stations)) {
				String name = text(station, "stationName");
				if (name.isBlank()) name = text(station, "name");
				addMapStop(stops, name, coordinate(station, "x", "y", 0, 0), false);
			}
			addMapStop(stops, text(subPath, "endName"),
				coordinate(subPath, "endX", "endY", 0, 0), transferEnd);
		}
		return List.copyOf(stops);
	}

	private static void addMapStop(
		List<TransitStopResponse> stops,
		String name,
		TransitCoordinateResponse coordinate,
		boolean transfer
	) {
		if (coordinate == null) return;
		for (int index = 0; index < stops.size(); index++) {
			TransitStopResponse existing = stops.get(index);
			if (existing.latitude() != coordinate.latitude()
				|| existing.longitude() != coordinate.longitude()) continue;

			String stopName = existing.name().isBlank() ? name : existing.name();
			if (transfer != existing.transfer() || !stopName.equals(existing.name())) {
				stops.set(index, new TransitStopResponse(
					stopName, coordinate.latitude(), coordinate.longitude(), transfer || existing.transfer()));
			}
			return;
		}
		stops.add(new TransitStopResponse(
			name, coordinate.latitude(), coordinate.longitude(), transfer));
	}

	static int transferCount(JsonNode path) {
		int transitLegCount = 0;
		for (JsonNode subPath : elements(path.path("subPath"))) {
			if (isTransit(subPath)) transitLegCount++;
		}
		if (transitLegCount == 0) {
			JsonNode info = path.path("info");
			if (!info.path("transitCount").isMissingNode()) {
				return Math.max(0, number(info, "transitCount") - 1);
			}
			return Math.max(0, number(info, "busTransitCount") + number(info, "subwayTransitCount") - 1);
		}
		return Math.max(0, transitLegCount - 1);
	}

	static String toLaneMapObject(String mapObject) {
		return mapObject.isBlank() || mapObject.contains("@") ? mapObject : "0:0@" + mapObject;
	}

	static List<String> toLaneMapObjects(String mapObject) {
		if (mapObject.isBlank()) return List.of();

		String[] components = mapObject.split("@");
		if (components.length > 1 && java.util.Arrays.stream(components)
			.allMatch(OdsayTransitService::isLaneObjectComponent)) {
			return java.util.Arrays.stream(components)
				.map(component -> "0:0@" + component)
				.toList();
		}
		return List.of(toLaneMapObject(mapObject));
	}

	private static boolean isLaneObjectComponent(String component) {
		String[] values = component.split(":");
		return values.length == 4 && java.util.Arrays.stream(values).allMatch(value -> value.matches("\\d+"));
	}

	static List<TransitMapLineResponse> parseMapLines(
		JsonNode path,
		JsonNode laneResponse,
		double baseLongitude,
		double baseLatitude,
		double startLatitude,
		double startLongitude,
		double endLatitude,
		double endLongitude
	) {
		List<TransitMapLineResponse> lines = new ArrayList<>(
			parseLaneMapLines(laneResponse, baseLongitude, baseLatitude));

		List<JsonNode> subPaths = elements(path.path("subPath"));
		for (int index = 0; index < subPaths.size(); index++) {
			JsonNode subPath = subPaths.get(index);
			if (number(subPath, "trafficType") != 3) continue;
			TransitCoordinateResponse start = index == 0
				? new TransitCoordinateResponse(startLatitude, startLongitude)
				: coordinate(subPaths.get(index - 1), "endX", "endY", 0, 0);
			if (start == null) {
				start = coordinate(subPath, "startX", "startY", 0, 0);
			}
			TransitCoordinateResponse end = index == subPaths.size() - 1
				? new TransitCoordinateResponse(endLatitude, endLongitude)
				: coordinate(subPaths.get(index + 1), "startX", "startY", 0, 0);
			if (end == null) {
				end = coordinate(subPath, "endX", "endY", 0, 0);
			}
			if (start != null && end != null) {
				lines.add(new TransitMapLineResponse("도보", true, false, List.of(start, end)));
			}
		}
		for (int index = 0; index < subPaths.size() - 1; index++) {
			JsonNode current = subPaths.get(index);
			JsonNode next = subPaths.get(index + 1);
			if (!isTransit(current) || !isTransit(next)) continue;

			TransitCoordinateResponse start = coordinate(current, "endX", "endY", 0, 0);
			TransitCoordinateResponse end = coordinate(next, "startX", "startY", 0, 0);
			if (start != null && end != null && !start.equals(end)) {
				lines.add(new TransitMapLineResponse("도보", true, false, List.of(start, end)));
			}
		}
		return lines;
	}

	private static List<TransitMapLineResponse> parseLaneMapLines(
		JsonNode laneResponse,
		double baseLongitude,
		double baseLatitude
	) {
		List<TransitMapLineResponse> lines = new ArrayList<>();
		if (laneResponse != null) {
			List<JsonNode> lanes = elements(laneResponse.path("result").path("lane"));
			for (JsonNode lane : lanes) {
				int trafficType = number(lane, "class") == 1 ? 2 : 1;
				String mode = trafficType == 2 ? "버스" : "지하철";
				for (JsonNode section : elements(lane.path("section"))) {
					List<TransitCoordinateResponse> points = new ArrayList<>();
					for (JsonNode point : elements(section.path("graphPos"))) {
						TransitCoordinateResponse coordinate = coordinate(
							point, "x", "y", baseLongitude, baseLatitude);
						if (coordinate != null) points.add(coordinate);
					}
					if (points.size() > 1) {
						lines.add(new TransitMapLineResponse(mode, false, false, points));
					}
				}
			}
		}
		return lines;
	}

	private static boolean isTransit(JsonNode subPath) {
		int trafficType = number(subPath, "trafficType");
		return trafficType == 1 || trafficType == 2 || trafficType == 4
			|| trafficType == 5 || trafficType == 6 || trafficType == 7;
	}

	private JsonNode requestOdsay(URI uri, String failureMessage) {
		JsonNode response;
		try {
			response = restClient.get().uri(uri).retrieve().body(JsonNode.class);
		} catch (RestClientResponseException exception) {
			LOGGER.log(System.Logger.Level.WARNING, "{0} (ODsay HTTP status {1}).",
				failureMessage, exception.getStatusCode().value());
			throw new ApiException(HttpStatus.BAD_GATEWAY, failureMessage);
		} catch (RestClientException exception) {
			Throwable cause = exception.getMostSpecificCause();
			String causeType = cause == null
				? exception.getClass().getSimpleName()
				: cause.getClass().getSimpleName();
			LOGGER.log(System.Logger.Level.WARNING, "{0} (transport failure: {1}).",
				failureMessage, causeType);
			throw new ApiException(HttpStatus.BAD_GATEWAY, failureMessage);
		}
		if (response == null) {
			LOGGER.log(System.Logger.Level.WARNING, "ODsay returned an empty response.");
			throw new ApiException(HttpStatus.BAD_GATEWAY, "ODsay에서 경로 응답을 받지 못했습니다.");
		}
		return response;
	}

	private TransitLegResponse toLeg(JsonNode subPath) {
		int trafficType = number(subPath, "trafficType");
		String mode = switch (trafficType) {
			case 1 -> "지하철";
			case 2 -> "버스";
			case 3 -> "도보";
			case 4 -> "기차";
			case 5 -> "고속버스";
			case 6 -> "시외버스";
			case 7 -> "항공";
			default -> "이동";
		};
		JsonNode lane = subPath.path("lane");
		if (lane.isArray() && !lane.isEmpty()) lane = lane.get(0);
		String routeName = text(lane, "name");
		if (routeName.isBlank()) routeName = text(lane, "busNo");
		if (routeName.isBlank() && trafficType == 4) {
			routeName = switch (number(subPath, "trainType")) {
				case 1 -> "KTX";
				case 2 -> "새마을호";
				case 3 -> "무궁화호";
				case 4 -> "누리로";
				case 5 -> "통근열차";
				case 6 -> "ITX";
				case 7 -> "ITX-청춘";
				case 8 -> "SRT";
				default -> "열차";
			};
		}
		return new TransitLegResponse(
			mode,
			routeName,
			text(subPath, "startName"),
			text(subPath, "endName"),
			number(subPath, "sectionTime"),
			number(subPath, "distance")
		);
	}

	private static int number(JsonNode node, String field) {
		return node.path(field).asInt(0);
	}

	private static String text(JsonNode node, String field) {
		JsonNode value = node.path(field);
		return value.isValueNode() ? value.asText() : "";
	}

	static URI withApiKey(UriComponentsBuilder builder, String apiKey) {
		return builder.queryParam("apiKey", "{apiKey}")
			.encode()
			.buildAndExpand(apiKey)
			.toUri();
	}

	private static String safeErrorMessage(String message) {
		String sanitized = message
			.replaceAll("[\\r\\n\\t]", " ")
			.replaceAll("(?i)(\"?(?:api[-_ ]?key|access[-_ ]?token|refresh[-_ ]?token|token|authorization|secret|password)\"?\\s*[:=]\\s*\"?)[^\"\\s,;}]+(\"?)", "$1[REDACTED]$2")
			.replaceAll("(?i)\\bBearer\\s+[^\\s,;]+", "Bearer [REDACTED]")
			.replaceAll("(?i)(https?://[^\\s?]+)\\?[^\\s]+", "$1?[REDACTED]")
			.replaceAll("[?&][^\\s=&]+=[^\\s&]+", "[REDACTED]")
			.replaceAll("\\b[A-Za-z0-9_-]{24,}\\b", "[REDACTED]");
		return sanitized.substring(0, Math.min(sanitized.length(), 200));
	}

	static String summarizeErrorResponse(JsonNode response) {
		JsonNode error = response.path("error");
		String code = errorCode(error);
		String message = errorMessage(error);
		String errorItems = error.isArray() ? summarizeErrorItems(error) : "";
		if (error.isArray() && !error.isEmpty()) {
			JsonNode firstError = error.get(0);
			if (code.isBlank()) {
				code = errorCode(firstError);
			}
			if (message.isBlank()) {
				message = errorMessage(firstError);
			}
			if (code.isBlank() && message.isBlank() && firstError.path("error").isObject()) {
				code = errorCode(firstError.path("error"));
				message = errorMessage(firstError.path("error"));
			}
		}
		if (code.isBlank()) {
			code = firstText(response, "errorCode", "error_code", "code", "status");
		}
		if (message.isBlank()) {
			message = firstText(response, "message", "msg", "errorMessage", "error_message",
				"error_description", "description", "detail");
		}
		return "rootFields=" + fieldNames(response)
			+ ", errorType=" + nodeType(error)
			+ ", errorFields=" + fieldNames(error)
			+ (errorItems.isBlank() ? "" : ", errorItems=" + errorItems)
			+ ", code=" + safeErrorMessage(code.isBlank() ? "unspecified" : code)
			+ ", message=" + safeErrorMessage(message);
	}

	private static String summarizeErrorItems(JsonNode errors) {
		List<String> summaries = new ArrayList<>();
		String code = "";
		String message = "";
		int itemCount = Math.min(errors.size(), 3);
		for (int index = 0; index < itemCount; index++) {
			JsonNode item = errors.get(index);
			String itemCode = errorCode(item);
			String itemMessage = errorMessage(item);
			if (itemCode.isBlank() && itemMessage.isBlank() && item.path("error").isObject()) {
				itemCode = errorCode(item.path("error"));
				itemMessage = errorMessage(item.path("error"));
			}
			if (code.isBlank()) {
				code = itemCode;
			}
			if (message.isBlank()) {
				message = itemMessage;
			}
			summaries.add("{" + nodeType(item)
				+ ", fields=" + fieldNames(item)
				+ ", code=" + safeErrorMessage(itemCode.isBlank() ? "unspecified" : itemCode)
				+ ", message=" + safeErrorMessage(itemMessage) + "}");
		}
		if (errors.size() > itemCount) {
			summaries.add("...");
		}
		return summaries.toString();
	}

	private static String errorCode(JsonNode node) {
		return firstText(node, "code", "errorCode", "error_code", "status");
	}

	private static String errorMessage(JsonNode node) {
		String message = firstText(node, "message", "msg", "errorMessage", "error_message",
			"error_description", "description", "detail");
		if (message.isBlank() && node.isValueNode()) {
			return node.asText();
		}
		return message;
	}

	private static String firstText(JsonNode node, String... fields) {
		for (String field : fields) {
			String value = text(node, field);
			if (!value.isBlank()) {
				return value;
			}
		}
		return "";
	}

	private static String fieldNames(JsonNode node) {
		if (!node.isObject()) {
			return "[]";
		}
		List<String> names = new ArrayList<>();
		var fields = node.propertyNames().iterator();
		while (fields.hasNext() && names.size() < 12) {
			String field = fields.next().replaceAll("[^A-Za-z0-9_.-]", "_");
			names.add(field.substring(0, Math.min(field.length(), 40)));
		}
		if (fields.hasNext()) {
			names.add("...");
		}
		return names.toString();
	}

	private static String nodeType(JsonNode node) {
		if (node.isMissingNode()) {
			return "missing";
		}
		if (node.isNull()) {
			return "null";
		}
		if (node.isObject()) {
			return "object";
		}
		if (node.isArray()) {
			return "array";
		}
		if (node.isValueNode()) {
			return "value";
		}
		return "other";
	}

	private static List<JsonNode> elements(JsonNode node) {
		List<JsonNode> result = new ArrayList<>();
		if (node.isArray()) {
			node.forEach(result::add);
		} else if (node.isObject()) {
			result.add(node);
		}
		return result;
	}

	private static TransitCoordinateResponse coordinate(
		JsonNode node,
		String longitudeField,
		String latitudeField,
		double longitudeOffset,
		double latitudeOffset
	) {
		double longitude = node.path(longitudeField).asDouble(Double.NaN) + longitudeOffset;
		double latitude = node.path(latitudeField).asDouble(Double.NaN) + latitudeOffset;
		if (!Double.isFinite(longitude) || !Double.isFinite(latitude)
			|| longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
			return null;
		}
		return new TransitCoordinateResponse(latitude, longitude);
	}
}
