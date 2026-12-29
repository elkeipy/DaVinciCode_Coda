# Changelog

## [1.2.0] — 2026-12-29

### Added

- 패 받기, 내 턴, 타일 뽑기, 추리 성공·실패, 탈락, 승리 효과
- 효과음(기본 꺼짐)과 진동(기본 켜짐), 켜고 끄는 버튼
- 게임 기록 전체 보기

### Fixed

- 휴대폰에서 타일과 남은 더미가 화면 밖으로 잘리던 문제 수정

## [1.1.2] — 2026-12-29

### Fixed

- 네트워크가 끊겼다 이어지면 새로고침해야 했던 문제 수정 — 자동으로 재접속해 게임이나 방으로 복귀
- 세션이 만료되면 멈춰 있지 않고 첫 화면으로 이동
- 들어갈 수 없는 방에서 로딩 화면에 멈추던 문제 수정
- 나간 사람의 닉네임을 다시 쓰면 `#2`처럼 번호가 붙던 문제 수정

### Added

- 연결이 끊겼을 때 안내 문구 표시

## [1.1.1] — 2026-12-29

### Security

- 상대의 숨김 타일과 더미 값이 클라이언트로 전송되던 문제 수정
- 로비에 공개된 `sessionId`로 다른 플레이어의 세션을 가로챌 수 있던 문제 수정

### Fixed

- 나간 사용자가 로비 접속자 목록에 계속 남던 문제 수정 (재접속용 세션은 5분간 보관)

### Changed

- 남은 더미를 색깔별로 묶어 표시
- 시작 직후 조커 대기 5초 동안 상대 타일을 색깔순으로 표시
- README를 랜딩페이지 형태로 개편
- `npm test`에 서버 테스트 추가

## [1.1.0] — 2026-06-25

### Added

- 드로우 후 5초 대기, 추리 제한 시간 30초
- 조커 숫자를 고르지 않으면 자동 배정
- 남은 더미 표시, 타일 상태별 외곽선, 첫 화면 버전 표시

### Changed

- 조커는 숫자만 고르면 자동으로 배치
- `VERSION` 변경 시 GitHub Pages 자동 배포

### Fixed

- 방에 들어갈 때 빈 화면이 나오던 문제 수정

## [1.0.0] — 2026-06-19

프로토타입 v1.0 — GitHub Pages + Render 배포 완료, 2인 플레이 QA 통과.

### Added

- `davinci-code-web` monorepo (client / server / shared)
- 실시간 멀티플레이어: 로비, 방, 채팅, 게임 전체 룰
- FirstPlan v0.6 + 룰 10 (턴 드로우, 추리 성공 후 재추리/패스)
- GitHub Pages 클라이언트 배포 (`.github/workflows/deploy-pages.yml`)
- Render 서버 배포 (`davincicode-coda.onrender.com`)
- 배포 스모크 스크립트 (`smoke-remote`, `smoke-pages`)

### Live URLs

- Play: https://elkeipy.github.io/DaVinciCode_Coda/
- API: https://davincicode-coda.onrender.com

### Known limitations

- Render Free: 15분 무활동 시 슬립 (cold start 30~90초)
- 인메모리 게임 상태 — 서버 재시작 시 방·게임 초기화

### Docs

- [[DeployPlan]], [[dev-tasks/deploy-render-pages]]

[1.0.0]: https://github.com/elkeipy/DaVinciCode_Coda/releases/tag/v1.0.0
