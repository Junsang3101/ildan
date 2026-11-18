# API & Service Communication Contracts

The repository now includes a Spring Boot API under `server/` for the group, place, recommendation, and meeting flows. The API uses synchronous JSON over HTTP and persists group and meeting data through JPA/MySQL.

## Service Catalog

| Service | Port | Category | Purpose |
|---|---:|---|---|
| Half Way Web | 8443 (Vite development default) | Client | Renders the home, group, and midpoint-selection experiences. |
| Half Way API | 8080 | API Layer | Spring Boot API for groups, members, places, recommendations, and confirmed meetings. |

## API Endpoints Inventory

The server implements these REST endpoints:

| Service | Method | Path | Request Type | Response Type |
|---|---|---|---|---|
| Half Way API | GET | `/api/v1/groups` | Optional query: `userId` (omitted means all groups) | `GroupResponse[]` |
| Half Way API | POST | `/api/v1/groups` | JSON: `{ name, nickname }` | `GroupResponse` (201; includes generated `id`, `inviteCode`, `currentUserId`) |
| Half Way API | GET | `/api/v1/groups/{groupId}` | Path: numeric `groupId` | `GroupResponse` with members and optional confirmed meeting |
| Half Way API | POST | `/api/v1/groups/join` | JSON: `{ inviteCode, nickname, startPlaceId }` | `GroupResponse` (rejects unknown/full invite code) |
| Half Way API | PATCH | `/api/v1/groups/{groupId}/members/me/start-location` | Header: `X-User-Id`; JSON: `{ placeId }` or `{ name, latitude, longitude }` | Updated `MemberResponse` |
| Half Way API | GET | `/api/v1/groups/{groupId}/recommendations` | Path: numeric `groupId` | Ranked top-five recommendations and member distances |
| Half Way API | PUT | `/api/v1/groups/{groupId}/meeting` | JSON: `{ placeId, date }` or `{ name, latitude, longitude, date }` | Confirmed `MeetingResponse` |
| Half Way API | GET | `/api/v1/meetings` | Optional query: `date=YYYY-MM-DD`, `userId` | `MeetingResponse[]` |
| Half Way API | GET | `/api/v1/places` | Optional query: `query` | Matching `PlaceResponse[]` |
| Half Way API | GET | `/api/v1/healthz` | None | `ok` |

Errors include 400 for malformed input, 403 for a non-member changing a start location, 404 for an unknown group/place/invite code, and 409 for a full group or database uniqueness conflict. Authentication is not implemented, so 401 is not currently returned by an auth layer.

## Management & Observability Endpoints

| Service | Endpoint | Custom Metrics |
|---|---|---|
| Half Way API | `GET /api/v1/healthz` | No custom metrics identified |

No metrics endpoint or custom metric registrations are present.

## DTOs & Contracts

- `CreateGroupRequest`, `JoinGroupRequest`, `SetStartLocationRequest`, and `ConfirmMeetingRequest`: validated JSON request records.
- `GroupResponse`, `MemberResponse`, `MeetingResponse`, `PlaceResponse`, and `RecommendationResponse`: immutable Java record response types.
- The backend uses `AppUser`, `GroupRoom`, `GroupMember`, `StartingLocation`, and `ConfirmedMeeting` as persistence entities. They are service-level data, not separate gateway aggregation DTOs.
- Place IDs currently equal the sample place names. Custom map pins are sent as a name and coordinates.

No OpenAPI/Swagger, GraphQL, or protobuf schema is present. Spring MVC serializes the API records as JSON; the frontend types in `src/meeting.ts` and `src/screens/GroupScreen.tsx` are not generated from the backend records.

## Communication Patterns

- **Synchronous:** browser-to-server REST/JSON; Spring MVC service calls synchronously persist through Spring Data JPA to MySQL. There are no queues or inter-service calls.
- **Persistence:** users, rooms, memberships, starting locations, and confirmed meetings map to the existing MySQL schema. JPA uses `ddl-auto=update`; MySQL URL/user/password can be set with `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`.
- **Midpoint recommendation:** the backend uses the same fixed 30-place catalog and straight-line Haversine distances as the UI. It ranks by `mean distance + (maximum - minimum)` and returns top five plus distances. It does not provide real route, travel-time, or fare estimates.
- **Map:** the UI remains a stylized map; backend place search uses a fixed local catalog. Custom pin coordinates can be persisted as a meeting or start point.
- **Capacity:** joining takes a pessimistic lock on the group row before checking the six-member limit. Unknown invite codes return 404; full groups return 409.
- **Resilience/discovery:** one API and database, with no configured retries, explicit client timeout, circuit breaker, gateway, or service discovery.
- **Security:** authentication and TLS are not implemented. `X-User-Id` and the optional `userId` query parameter are user-supplied identifiers, not credentials. The unauthenticated list endpoints can expose group and location data, so this is a local/demo backend until real authentication and per-group authorization are added.

## Service Technology Matrix

| Service | Web | Data Access | Discovery | Gateway | Actuator | Cache | Metrics |
|---|---|---|---|---|---|---|---|
| Half Way Web | React + Vite | `localStorage` fallback/demo | None | None | None | Browser state | None |
| Half Way API | Spring MVC | Spring Data JPA / MySQL | None | None | Custom `/api/v1/healthz` | None | None |

## Service Communication Sequence

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
~~~mermaid
sequenceDiagram
    participant Client as "Web Client"
    participant API as "Half Way Spring API"
    participant Store as "MySQL Database"
    Client->>API: POST /api/v1/groups
    API->>Store: Save user group and membership
    Store-->>API: Saved group ID and user ID
    API-->>Client: 201 GroupResponse with invite code
    Client->>API: POST /api/v1/groups/join
    API->>Store: Lock group and add member
    Store-->>API: Group members and start places
    API-->>Client: 200 GroupResponse
    Client->>API: GET /api/v1/groups/groupId/recommendations
    API->>Store: Load member locations
    Store-->>API: Start coordinates
    API->>API: Rank sample places by straight-line distance
    API-->>Client: 200 Top five recommendations
    Client->>API: PUT /api/v1/groups/groupId/meeting
    API->>Store: Save confirmed place and date
    Store-->>API: Saved meeting
    API-->>Client: 200 MeetingResponse
~~~

> The API is implemented, but the React frontend still uses its browser-side demo state and has not yet been wired to these endpoints.
