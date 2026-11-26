# Half Way API 서버

Spring Boot 4 / Java 21 기반 API입니다. 프로젝트의 UI 시제품에서 브라우저 `localStorage`와 샘플 데이터로 처리하던 그룹, 출발지, 중간 지점 추천, 약속 확정 기능을 MySQL에 저장하는 서버로 구현했습니다.

## 실행

- Java 21
- MySQL 데이터베이스 `halfway_app`
- 기본 포트 `8080`

`database/schema.sql`에 있는 DB 스키마를 준비한 뒤, 저장소 루트의 `.env`에서 API/웹 포트, 프론트엔드 주소, DB 접속 정보, 카카오 지도 JavaScript 키와 ODsay 대중교통 API 키를 설정합니다. 처음에는 루트의 `.env.example`을 `.env`로 복사하고 필요한 키를 입력하세요. 서버 주소(`/`)는 `FRONTEND_URL`로 설정한 프론트엔드로 이동합니다.

```powershell
cd E:\git_repo\ildan\server
.\gradlew.bat bootRun
```

Spring은 `server/src/main/resources/application.properties`에서 저장소 루트 `.env`를 읽고, Vite도 저장소 루트를 환경변수 디렉터리로 사용합니다. `.env`는 Git에서 제외되며, 공유할 설정 형식은 루트 `.env.example`에 기록합니다. Windows 환경변수는 `.env` 값보다 우선합니다. 현재 앱은 JPA `ddl-auto=update`를 사용해 엔티티 변경을 기존 DB에 반영합니다.

현재 로그인 기능이 없어 모든 방을 비로그인 방으로 취급합니다. 그룹 상세 화면을 보는 동안 30초마다 접속 상태를 기록하고, 마지막 활동 후 10분이 지나면 서버가 1분 간격으로 방과 멤버·출발지·약속 및 연결되지 않은 익명 사용자 데이터를 정리합니다. 기존 방은 마지막 활동 기록이 없으면 생성 시각을 기준으로 정리합니다.

대중교통 경로는 서버가 `ODSAY_API_KEY`로 ODsay 경로 검색과 노선 그래픽 API를 호출합니다. 지도에는 각 멤버의 추천 경로를 실선으로, 출발지·도착지에서 정류장까지의 도보 구간을 점선으로 표시합니다. 키를 설정하거나 변경한 뒤에는 Spring 서버를 재시작하세요. 경로 검색과 노선 그래픽 요청이 멤버별로 발생하므로 ODsay 앱의 요금제와 호출 한도를 확인하세요.

테스트:

```powershell
.\gradlew.bat test
```

테스트는 H2 메모리 DB를 사용하므로 별도 MySQL이 필요 없습니다. Gradle wrapper가 기본 빌드 도구입니다. `pom.xml`의 의존성도 함께 관리하지만, 현재 저장소에 Maven Wrapper 설정(`.mvn/wrapper`)은 없어 `mvnw.cmd`는 실행되지 않습니다.

## API

기본 주소는 `http://localhost:8080`입니다. 요청과 응답은 JSON이며, 그룹 ID는 숫자입니다.

| Method | Path | 기능 |
|---|---|---|
| `GET` | `/api/v1/groups?userId={userId}` | 그룹 목록. `userId` 생략 시 모든 그룹 |
| `POST` | `/api/v1/groups` | 그룹 생성 및 방장 등록 |
| `GET` | `/api/v1/groups/{groupId}` | 그룹과 멤버 조회 |
| `POST` | `/api/v1/groups/join` | 초대 코드로 그룹 가입 |
| `PATCH` | `/api/v1/groups/{groupId}/members/me/start-location` | 현재 멤버의 출발지 변경 |
| `GET` | `/api/v1/groups/{groupId}/recommendations` | 멤버 출발지 기반 중간 장소 상위 5곳 |
| `GET` | `/api/v1/groups/{groupId}/transit-routes?latitude={lat}&longitude={lng}` | 멤버별 ODsay 대중교통 경로 및 지도 노선 좌표 |
| `PUT` | `/api/v1/groups/{groupId}/meeting` | 그룹 약속 장소와 날짜 확정 |
| `GET` | `/api/v1/meetings?date=2026-11-18&userId={userId}` | 날짜별 약속 조회. `userId` 생략 시 전체 |
| `GET` | `/api/v1/places?query=서울` | 샘플 장소 검색 |
| `GET` | `/api/v1/healthz` | 서버 상태 확인 |

### 대표 요청

그룹 생성:

```json
{
  "name": "대학 동기들",
  "nickname": "지민"
}
```

생성 응답의 `id`, `inviteCode`, `currentUserId`를 다음 화면에서 사용합니다. 그룹 가입:

```json
{
  "inviteCode": "응답에서_받은_초대코드",
  "nickname": "재현",
  "startPlaceId": "서울역"
}
```

출발지 변경은 `X-User-Id: {currentUserId}` 헤더와 다음 JSON을 보냅니다. `placeId` 대신 `name`, `latitude`, `longitude`를 보내 지도에서 직접 찍은 좌표를 지정할 수도 있습니다.

```json
{
  "placeId": "홍대입구역"
}
```

약속 확정은 아래 중 하나를 보냅니다. 날짜를 생략하면 한국 기준 오늘 날짜가 사용됩니다.

```json
{
  "placeId": "서울역",
  "date": "2026-11-18"
}
```

## 동작 및 제한

- 장소 검색과 추천은 프런트엔드와 같은 30개 샘플 장소를 사용합니다. 추천 점수는 직선거리 평균에 멤버 간 최대·최소 거리 차이를 더합니다. 대중교통 경로와 노선 좌표는 ODsay 응답을 사용합니다.
- 추천은 멤버가 2명 이상이고 모두 출발지를 설정한 경우에만 결과를 반환합니다.
- 그룹 최대 인원은 6명이며, 초대 코드는 서버가 생성합니다.
- `X-User-Id`는 임시 식별자일 뿐 인증 수단이 아닙니다. 현재 로그인, 인증/인가, HTTPS 설정이 없으며 `userId`를 지정하지 않은 목록/약속 조회는 모든 그룹 데이터가 노출될 수 있습니다. **로컬 과제·시연용이며 실제 배포 전에 로그인과 그룹 권한 검사를 추가해야 합니다.**
- 웹 개발 서버에서 호출할 수 있도록 `localhost`/`127.0.0.1` 포트 8443, 5173의 CORS를 허용했습니다.

## Git에 올리지 말아야 할 파일

`server/.gitignore`는 Gradle/Maven 빌드 결과, 개인 IDE 파일, `.env` 환경 설정과 키/인증서 파일을 제외합니다. DB 비밀번호, 토큰, 개인 인증서는 코드나 커밋된 설정 파일에 넣지 말고 로컬 환경 변수 또는 비밀 저장소를 사용하세요.
