# Half Way API 서버

Spring Boot 4.2 / Java 21 기반 API입니다. 프로젝트의 UI 시제품에서 브라우저 `localStorage`와 샘플 데이터로 처리하던 그룹, 출발지, 중간 지점 추천, 약속 확정 기능을 MySQL에 저장하는 서버로 구현했습니다.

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

## GitHub Pages 및 Cloudflare Tunnel 배포

로컬 개발 시 웹은 `http://localhost:8443`, API는 `http://localhost:8080`에서 동작합니다. 개발용 Vite 서버는 `/api` 요청을 API 서버로 프록시하고 프론트엔드는 같은 출처로 요청하므로, macOS Safari 등 브라우저의 서드파티 쿠키 차단으로 CSRF 쿠키가 누락되는 문제를 피합니다. 기본 프록시 대상은 `http://localhost:8080`이며, 서버 주소가 다르면 루트 `.env`의 `API_PROXY_TARGET`을 지정하세요. 개발 환경에서 `VITE_API_BASE_URL`을 설정하면 프록시 대신 해당 주소를 직접 사용합니다. 공개 배포에서는 GitHub Pages가 프론트엔드를 HTTPS 주소로 제공하고, Cloudflare Tunnel이 백엔드 포트 `8080`을 공개 HTTPS 주소로 연결합니다. 주소/포트를 소스 코드 값에 직접 고정하지 않고 루트 `.env`와 GitHub Actions 저장소 변수로 설정합니다.

GitHub Pages 배포 워크플로는 `server-branch_1` 브랜치의 push 또는 수동 실행으로 `web-final`을 빌드합니다. 저장소 **Settings → Pages → Build and deployment → Source**를 `GitHub Actions`로 설정하고, **Settings → Secrets and variables → Actions → Variables**에 다음 저장소 변수를 등록하세요.

| Variable | Example | Purpose |
|---|---|---|
| `API_PUBLIC_URL` | `https://your-api.trycloudflare.com` | 공개 백엔드 주소. 프론트 API 요청과 Google OAuth 콜백 주소에 사용 |
| `VITE_WEB_BASE_PATH` | `/ildan/` | 기본 GitHub Pages 프로젝트 사이트 경로. Pages 커스텀 도메인을 쓰면 `/` |
| `VITE_KAKAO_MAP_APP_KEY` | Kakao JavaScript key | 카카오 지도 로딩 |

백엔드 실행 환경(로컬 루트 `.env` 또는 서버의 환경 변수)에는 `API_PUBLIC_URL`, `FRONTEND_URL`, `FRONTEND_ORIGINS`, Google OAuth 자격 증명을 설정합니다. 기본 GitHub Pages 주소를 쓰면 예시는 `API_PUBLIC_URL=https://your-api.trycloudflare.com`, `FRONTEND_URL=https://junsang3101.github.io/ildan/`, `FRONTEND_ORIGINS=https://junsang3101.github.io`입니다. `FRONTEND_ORIGINS`는 경로를 제외한 origin 목록이며 여러 origin은 쉼표로 구분합니다. OAuth 클라이언트의 승인된 리디렉션 URI에는 `https://your-api.trycloudflare.com/login/oauth2/code/google`을 등록해야 합니다. `GOOGLE_CLIENT_SECRET`은 서버 비밀 환경 변수에만 보관하고 GitHub Pages 변수나 프론트엔드 빌드에 넣지 마세요.

현재 `trycloudflare.com` 임시 URL은 터널을 다시 만들면 바뀔 수 있습니다. 주소가 바뀔 때마다 서버의 `API_PUBLIC_URL`, Pages의 저장소 변수 `API_PUBLIC_URL`, Google OAuth 승인 리디렉션 URI를 함께 갱신하고 Pages를 다시 배포해야 합니다. 주소 변경을 피하려면 고정 hostname을 쓰는 Named Tunnel을 사용하세요. 세션 쿠키 기본값은 로컬 개발용 `SESSION_COOKIE_SECURE=false`, `SESSION_COOKIE_SAME_SITE=lax`입니다. HTTPS 배포에서는 `SESSION_COOKIE_SECURE=true`로 설정하세요. 프론트와 API가 서로 다른 사이트(GitHub Pages와 Cloudflare 임시 도메인 등)라면 `SESSION_COOKIE_SAME_SITE=none`도 필요할 수 있지만, 브라우저의 서드파티 쿠키 차단 정책에 따라 세션이 제한될 수 있습니다. 안정적인 로그인에는 프론트/API를 같은 사이트의 도메인으로 제공하거나 같은 사이트 프록시를 구성하는 편이 좋습니다.

Google OAuth 로그인을 설정하면 `users` 테이블에 Google 고유 식별자와 이메일이 저장되고, 로그인 사용자가 생성하거나 가입한 그룹은 해당 계정에 연결됩니다. 기존 게스트 그룹은 계정에 자동 연결하지 않습니다. Google 계정이 포함된 그룹은 10분 비활성 자동 정리에서 제외하며, 그룹 삭제 API는 그룹장만 사용할 수 있고 계정 레코드는 보존합니다. 게스트 기능은 계속 사용할 수 있으며, Google 계정 요청은 세션 사용자로 처리하고 변경 요청은 CSRF 토큰으로 보호합니다.

Google 로그인을 로컬에서 테스트하려면 승인된 리디렉션 URI에 `http://localhost:8080/login/oauth2/code/google`을 등록하세요. 공개 배포에서는 `API_PUBLIC_URL`의 HTTPS 주소에 `/login/oauth2/code/google`을 붙인 주소를 등록합니다. Google OAuth 동의 화면이 테스트 상태라면 로그인할 Google 계정도 테스트 사용자로 추가하세요. 로그인 상태는 `/api/v1/auth/me`, 설정 상태는 `/api/v1/auth/config`에서 확인할 수 있습니다.

그룹 상세 화면을 보는 동안 30초마다 접속 상태를 기록하고, 마지막 활동 후 10분이 지나면 서버가 1분 간격으로 비활성 게스트 그룹과 멤버·출발지·약속 및 연결되지 않은 게스트 사용자 데이터를 정리합니다. 기존 방은 마지막 활동 기록이 없으면 생성 시각을 기준으로 정리합니다.

대중교통 경로는 서버가 `ODSAY_API_KEY`로 ODsay 경로 검색과 노선 그래픽 API를 호출합니다. 경로 검색 결과 중 첫 번째 추천 경로만 사용하며 지도에는 해당 경로와 도보 구간을 표시합니다. 검색 응답에 여러 후보가 있어도 후보별로 API를 재호출하지 않습니다. 대신 멤버마다 한 번의 경로 검색과 지도 선형 조회가 각각 발생할 수 있고, 핀을 옮길 때마다 새 조회가 필요합니다. ODsay가 제공하는 도시 간 결과에는 기차·고속/시외버스 등이 포함될 수 있습니다. OSM Overpass 공개 서비스에서 기차 선로 및 버스 도로망을 구간별로 조회해 OSM 네트워크 상의 최단 연결선을 그립니다. 이는 실제 열차/버스 운행경로가 아닌 근사선이며, 지도에서 점선과 안내문으로 구분합니다. 동일 구간은 서버 메모리에 캐시합니다. 따라서 새 구간을 조회할 때 서버의 인터넷 연결이 필요하며 OSM API 키는 필요하지 않습니다. OSM 조회가 실패해도 경로 시간·요금·환승 정보는 반환됩니다. 지도에는 `© OpenStreetMap contributors` 출처를 표시합니다. OSM 데이터는 Open Database License (ODbL)에 따라 제공됩니다. 환승 수는 도보를 제외한 ODsay 경로 구간 수를 기준으로 계산합니다. ODsay 안내에 따라 도시 간 경로의 출발·도착 터미널까지 연결하는 도시 내 경로를 추가 조회해야 할 수 있습니다. 키를 설정하거나 변경한 뒤에는 Spring 서버를 재시작하세요.

Google 로그인 상태에서 지도 GPS 위치 공유를 켜면 현재 위치가 그룹 멤버에게 표시됩니다. 좌표는 서버 메모리에만 보관하고 90초 동안 갱신되지 않으면 자동 만료하며, 공유를 끄거나 지도 화면을 나가면 삭제를 요청합니다. 브라우저가 30초 간격으로 위치를 갱신하고, 다른 멤버의 지도는 15초 간격으로 공유 위치를 확인합니다. 서버 재시작 시 메모리의 공유 위치는 사라집니다.

테스트:

```powershell
.\gradlew.bat test
```

테스트는 H2 메모리 DB를 사용하므로 별도 MySQL이 필요 없습니다. Gradle wrapper가 기본 빌드 도구입니다. `pom.xml`의 의존성도 함께 관리하지만, 현재 저장소에 Maven Wrapper 설정(`.mvn/wrapper`)은 없어 `mvnw.cmd`는 실행되지 않습니다.

## API

기본 주소는 `http://localhost:8080`입니다. 요청과 응답은 JSON이며, 그룹 ID는 숫자입니다.

| Method | Path | 기능 |
|---|---|---|
| `GET` | `/api/v1/auth/config` | Google 로그인 설정 여부 |
| `GET` | `/api/v1/auth/me` | 현재 로그인 계정 조회 (`204`는 게스트 상태) |
| `GET` | `/api/v1/auth/csrf` | 변경 요청용 CSRF 토큰 발급 |
| `POST` | `/api/v1/auth/logout` | 로그아웃 |
| `GET` | `/api/v1/groups` | 현재 Google 계정 또는 `X-Guest-Token` 참가자의 그룹 목록. 인증 정보가 없으면 빈 목록 |
| `POST` | `/api/v1/groups` | 그룹 생성 및 방장 등록 |
| `GET` | `/api/v1/groups/{groupId}` | 그룹과 멤버 조회 |
| `POST` | `/api/v1/groups/join` | 초대 코드로 그룹 가입 |
| `DELETE` | `/api/v1/groups/{groupId}` | 그룹장 전용 그룹 삭제 |
| `PATCH` | `/api/v1/groups/{groupId}/members/me/start-location` | 현재 멤버의 출발지 변경 |
| `PUT` | `/api/v1/groups/{groupId}/members/me/shared-location` | 현재 멤버의 임시 GPS 위치 공유 |
| `DELETE` | `/api/v1/groups/{groupId}/members/me/shared-location` | 현재 멤버의 GPS 위치 공유 중단 |
| `GET` | `/api/v1/groups/{groupId}/shared-locations` | 그룹 멤버의 공유 중인 GPS 위치 조회 |
| `GET` | `/api/v1/groups/{groupId}/recommendations` | 멤버 출발지 기반 중간 장소 상위 5곳 |
| `GET` | `/api/v1/groups/{groupId}/transit-routes?latitude={lat}&longitude={lng}` | 참가자 전용 멤버별 ODsay 경로 및 지도 선형. `X-Guest-Token`과 함께 `startLatitude`, `startLongitude`를 보내면 현재 위치를 저장하지 않고 이번 경로의 출발지로만 사용 |
| `PUT` | `/api/v1/groups/{groupId}/meeting` | 그룹 약속 장소와 날짜 확정 |
| `GET` | `/api/v1/meetings?date=2026-11-18` | 현재 Google 계정 또는 `X-Guest-Token` 참가 그룹의 약속 조회 |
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

게스트 생성 응답에는 `guestAccessToken`도 포함됩니다. 이 값은 참가 권한이므로 클라이언트가 보관하고 외부에 공유하지 않아야 합니다. `X-User-Id`는 인증 수단으로 사용하지 않습니다. 그룹 가입:

```json
{
  "inviteCode": "응답에서_받은_초대코드",
  "nickname": "재현",
  "startName": "서울역",
  "startLatitude": 37.555,
  "startLongitude": 126.971
}
```

게스트의 그룹 상세·변경 요청에는 생성/가입 응답에서 받은 `X-Guest-Token` 헤더를 보냅니다. Google 로그인 요청은 서버 세션에서 사용자를 확인합니다. 출발지 변경은 다음 JSON을 보냅니다. `placeId` 대신 `name`, `latitude`, `longitude`를 보내 지도에서 직접 찍은 좌표를 지정할 수도 있습니다.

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
- 그룹 상세·추천·노선·약속·변경 API는 참가자 권한을 확인합니다. Google 로그인 사용자는 서버 세션으로, 게스트는 서버가 발급한 임의 토큰의 SHA-256 해시로 확인하며 클라이언트가 보낸 숫자 사용자 ID는 권한 판정에 사용하지 않습니다. 토큰은 생성/가입 응답에서만 반환됩니다.
- 인증 정보가 없는 그룹 및 약속 목록은 빈 목록을 반환합니다. 그룹 GPS 공유는 Google 로그인 사용자만 사용할 수 있으며 참가 여부도 확인합니다.
- 웹 개발 서버에서 세션 쿠키와 CSRF 토큰을 사용할 수 있도록 `localhost`/`127.0.0.1` 포트 8443, 5173의 CORS에 자격 증명, `X-Guest-Token`, CSRF 헤더를 허용했습니다.

## Git에 올리지 말아야 할 파일

`server/.gitignore`는 Gradle/Maven 빌드 결과, 개인 IDE 파일, `.env` 환경 설정과 키/인증서 파일을 제외합니다. DB 비밀번호, 토큰, 개인 인증서는 코드나 커밋된 설정 파일에 넣지 말고 로컬 환경 변수 또는 비밀 저장소를 사용하세요.
