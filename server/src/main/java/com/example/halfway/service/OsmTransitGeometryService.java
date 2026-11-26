package com.example.halfway.service;

import com.example.halfway.api.ApiDtos.TransitCoordinateResponse;
import com.example.halfway.api.ApiDtos.TransitMapLineResponse;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OsmTransitGeometryService {
	private static final System.Logger LOGGER = System.getLogger(OsmTransitGeometryService.class.getName());
	private static final List<String> OVERPASS_ENDPOINTS = List.of(
		"https://overpass.private.coffee/api/interpreter",
		"https://overpass-api.de/api/interpreter"
	);
	private static final double QUERY_RADIUS_METERS = 7_000;
	private static final double MAX_NEAREST_TRACK_METERS = 8_000;
	private static final int MAX_QUERY_POINTS = 80;

	private final RestClient restClient = RestClient.create();
	private final Map<String, List<TransitMapLineResponse>> routeCache = new ConcurrentHashMap<>();

	public List<TransitMapLineResponse> routeLines(JsonNode path) {
		List<TransitMapLineResponse> lines = new ArrayList<>();
		for (JsonNode subPath : elements(path.path("subPath"))) {
			int trafficType = subPath.path("trafficType").asInt(0);
			String mode = switch (trafficType) {
				case 4 -> "기차";
				case 5 -> "고속버스";
				case 6 -> "시외버스";
				default -> "";
			};
			if (mode.isBlank()) continue;

			TransitCoordinateResponse start = coordinate(subPath, "startY", "startX");
			TransitCoordinateResponse end = coordinate(subPath, "endY", "endX");
			if (start == null || end == null) continue;

			String cacheKey = cacheKey(mode, start, end);
			lines.addAll(routeCache.computeIfAbsent(cacheKey, ignored -> findRouteLine(start, end, mode)));
		}
		return List.copyOf(lines);
	}

	static List<TransitMapLineResponse> findRouteLine(
		JsonNode osmResponse,
		TransitCoordinateResponse start,
		TransitCoordinateResponse end,
		String mode
	) {
		Map<Long, TransitCoordinateResponse> coordinates = new HashMap<>();
		Map<Long, List<Edge>> graph = new HashMap<>();
		for (JsonNode way : elements(osmResponse.path("elements"))) {
			List<JsonNode> nodes = elements(way.path("nodes"));
			List<JsonNode> geometry = elements(way.path("geometry"));
			if (nodes.size() < 2 || nodes.size() != geometry.size()) continue;

			for (int index = 0; index < nodes.size(); index++) {
				long id = nodes.get(index).asLong(-1);
				TransitCoordinateResponse point = coordinate(geometry.get(index), "lat", "lon");
				if (id < 0 || point == null) continue;
				coordinates.put(id, point);
			}
			for (int index = 1; index < nodes.size(); index++) {
				long from = nodes.get(index - 1).asLong(-1);
				long to = nodes.get(index).asLong(-1);
				TransitCoordinateResponse fromPoint = coordinates.get(from);
				TransitCoordinateResponse toPoint = coordinates.get(to);
				if (fromPoint == null || toPoint == null || from < 0 || to < 0) continue;
				double distance = distanceMeters(fromPoint, toPoint);
				graph.computeIfAbsent(from, ignored -> new ArrayList<>()).add(new Edge(to, distance));
				graph.computeIfAbsent(to, ignored -> new ArrayList<>()).add(new Edge(from, distance));
			}
		}
		if (graph.isEmpty()) return List.of();

		Long startNode = nearestNode(coordinates, start);
		Long endNode = nearestNode(coordinates, end);
		if (startNode == null || endNode == null || startNode.equals(endNode)) return List.of();

		List<Long> route = shortestPath(graph, startNode, endNode);
		if (route.size() < 2) return List.of();
		List<TransitCoordinateResponse> points = route.stream()
			.map(coordinates::get)
			.toList();
		return List.of(new TransitMapLineResponse(mode, false, true, points));
	}

	private List<TransitMapLineResponse> findRouteLine(
		TransitCoordinateResponse start,
		TransitCoordinateResponse end,
		String mode
	) {
		double distanceMeters = distanceMeters(start, end);
		int queryPoints = Math.max(1, (int) Math.ceil(distanceMeters / 8_000));
		if (queryPoints > MAX_QUERY_POINTS) {
			LOGGER.log(System.Logger.Level.WARNING, "Skipping OSM geometry lookup for a route that is too long.");
			return List.of();
		}

		String query = overpassQuery(start, end, queryPoints, mode.equals("기차"));
		JsonNode response = fetchWays(query);
		if (response == null) return List.of();
		return findRouteLine(response, start, end, mode);
	}

	private JsonNode fetchWays(String query) {
		RestClientException lastFailure = null;
		for (String endpoint : OVERPASS_ENDPOINTS) {
			try {
				URI uri = UriComponentsBuilder.fromUriString(endpoint)
					.queryParam("data", query)
					.build()
					.encode()
					.toUri();
				JsonNode response = restClient.get()
					.uri(uri)
					.header("User-Agent", "HalfwayTransitMap/1.0")
					.retrieve()
					.body(JsonNode.class);
				if (response != null) return response;
				lastFailure = new RestClientException("Empty OSM response");
			} catch (RestClientException exception) {
				lastFailure = exception;
			}
		}
		LOGGER.log(System.Logger.Level.WARNING, "OSM geometry lookup failed; transit directions will be returned without map geometry.",
			lastFailure);
		return null;
	}

	private static String overpassQuery(
		TransitCoordinateResponse start,
		TransitCoordinateResponse end,
		int queryPoints,
		boolean railway
	) {
		StringBuilder query = new StringBuilder("[out:json][timeout:40];(");
		for (int index = 0; index <= queryPoints; index++) {
			double ratio = (double) index / queryPoints;
			double latitude = start.latitude() + (end.latitude() - start.latitude()) * ratio;
			double longitude = start.longitude() + (end.longitude() - start.longitude()) * ratio;
			query.append("way(around:")
				.append((int) QUERY_RADIUS_METERS)
				.append(',')
				.append(latitude)
				.append(',')
				.append(longitude)
				.append(')');
			if (railway) {
				query.append("[\"railway\"=\"rail\"];");
			} else {
				query.append("[\"highway\"~\"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$\"];");
			}
		}
		return query.append(");out body geom;").toString();
	}

	private static Long nearestNode(
		Map<Long, TransitCoordinateResponse> coordinates,
		TransitCoordinateResponse target
	) {
		return coordinates.entrySet().stream()
			.min(Comparator.comparingDouble(entry -> distanceMeters(entry.getValue(), target)))
			.filter(entry -> distanceMeters(entry.getValue(), target) <= MAX_NEAREST_TRACK_METERS)
			.map(Map.Entry::getKey)
			.orElse(null);
	}

	private static List<Long> shortestPath(Map<Long, List<Edge>> graph, long start, long end) {
		Map<Long, Double> distances = new HashMap<>();
		Map<Long, Long> previous = new HashMap<>();
		PriorityQueue<NodeDistance> queue = new PriorityQueue<>(Comparator.comparingDouble(NodeDistance::distance));
		distances.put(start, 0.0);
		queue.add(new NodeDistance(start, 0.0));

		while (!queue.isEmpty()) {
			NodeDistance current = queue.poll();
			if (current.distance() > distances.getOrDefault(current.node(), Double.POSITIVE_INFINITY)) continue;
			if (current.node() == end) break;
			for (Edge edge : graph.getOrDefault(current.node(), List.of())) {
				double nextDistance = current.distance() + edge.distance();
				if (nextDistance >= distances.getOrDefault(edge.to(), Double.POSITIVE_INFINITY)) continue;
				distances.put(edge.to(), nextDistance);
				previous.put(edge.to(), current.node());
				queue.add(new NodeDistance(edge.to(), nextDistance));
			}
		}

		if (!distances.containsKey(end)) return List.of();
		List<Long> route = new ArrayList<>();
		for (Long node = end; node != null; node = previous.get(node)) {
			route.add(node);
			if (node == start) break;
		}
		if (route.get(route.size() - 1) != start) return List.of();
		java.util.Collections.reverse(route);
		return List.copyOf(route);
	}

	private static TransitCoordinateResponse coordinate(JsonNode node, String latitudeField, String longitudeField) {
		double latitude = node.path(latitudeField).asDouble(Double.NaN);
		double longitude = node.path(longitudeField).asDouble(Double.NaN);
		if (!Double.isFinite(latitude) || !Double.isFinite(longitude)
			|| latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
			return null;
		}
		return new TransitCoordinateResponse(latitude, longitude);
	}

	private static List<JsonNode> elements(JsonNode node) {
		List<JsonNode> result = new ArrayList<>();
		if (node.isArray()) node.forEach(result::add);
		else if (node.isObject()) result.add(node);
		return result;
	}

	private static double distanceMeters(TransitCoordinateResponse first, TransitCoordinateResponse second) {
		double latitudeDifference = Math.toRadians(second.latitude() - first.latitude());
		double longitudeDifference = Math.toRadians(second.longitude() - first.longitude());
		double haversine = Math.pow(Math.sin(latitudeDifference / 2), 2)
			+ Math.cos(Math.toRadians(first.latitude())) * Math.cos(Math.toRadians(second.latitude()))
			* Math.pow(Math.sin(longitudeDifference / 2), 2);
		return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
	}

	private static String cacheKey(String mode, TransitCoordinateResponse start, TransitCoordinateResponse end) {
		return String.format("%s:%.4f,%.4f:%.4f,%.4f",
			mode,
			start.latitude(), start.longitude(), end.latitude(), end.longitude());
	}

	private record Edge(long to, double distance) {
	}

	private record NodeDistance(long node, double distance) {
	}
}
