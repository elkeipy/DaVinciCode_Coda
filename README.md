<div align="center">

# 🎨 Da Vinci Code

### 숨겨진 숫자를 추리하고, 끝까지 살아남으세요

설치 없이 브라우저에서 바로 즐기는 **2~4인 실시간 다빈치코드**

[![Version](https://img.shields.io/badge/version-1.2.0-5eead4)](CHANGELOG.md)
[![Deploy](https://github.com/elkeipy/DaVinciCode_Coda/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/elkeipy/DaVinciCode_Coda/actions/workflows/deploy-pages.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react)
![Socket.io](https://img.shields.io/badge/Socket.io-010101?logo=socketdotio)

## [▶ 지금 플레이하기](https://elkeipy.github.io/DaVinciCode_Coda/)

회원가입 없이 닉네임만 입력하면 됩니다.<br>
<sub>무료 서버라 한동안 접속이 없었다면 첫 연결에 30~90초가 걸릴 수 있습니다.</sub>

<br>

<img src="docs/images/lobby.png" width="30%" alt="대기 중인 방과 채팅이 보이는 로비 화면">
&nbsp;
<img src="docs/images/game-board.png" width="30%" alt="상대의 숨김 타일을 선택한 게임 보드 화면">
&nbsp;
<img src="docs/images/guess-panel.png" width="30%" alt="숫자 또는 조커를 선언하는 추리 화면">

<sub>로비 · 게임 보드 · 추리 선언</sub>

[플레이 방법](#플레이-방법) · [게임 룰](#게임-룰) · [로컬 실행](#로컬-실행) · [문서](#문서)

</div>

---

## 특징

| | |
|---|---|
| ⚡ **실시간 대전** | 드로우, 추리, 타일 공개가 모든 플레이어 화면에 바로 반영됩니다. |
| 📱 **모바일 세로 화면** | 한 손으로 타일을 고르고 추리할 수 있습니다. PC 브라우저도 지원합니다. |
| ⏱️ **늘어지지 않는 턴** | 추리 제한 시간은 30초입니다. |
| 🃏 **조커 포함 26장** | 원하는 숫자로 위장한 조커가 추리를 흔듭니다. |
| 💬 **로비·방 채팅** | 상대를 모으고, 게임 중에도 대화할 수 있습니다. |
| 🎆 **찰진 효과** | 패를 받고, 맞히고, 틀릴 때마다 화면 효과와 효과음, 진동이 따라옵니다. |
| 🔄 **자동 재접속** | 연결이 끊겨도 새로고침 없이 하던 게임이나 방으로 돌아갑니다. |
| 👀 **탈락 후 관전** | 타일이 모두 공개되어도 남은 승부를 지켜볼 수 있습니다. |

## 플레이 방법

1. [게임에 접속](https://elkeipy.github.io/DaVinciCode_Coda/)해 닉네임(2~12자)을 입력합니다.
2. 로비에서 **방 만들기**를 누르거나, 대기 중인 방에 **들어가기**로 참여합니다.
3. 2명 이상 모이면 방장이 게임을 시작합니다.
4. 내 턴에 상대의 `?` 타일을 고르고 **추리**를 눌러 숫자나 조커를 선언합니다.

효과음은 처음에 꺼져 있습니다. 게임 화면 위쪽의 🔇를 누르면 켜지고, 진동은 📳로 켜고 끕니다(지원하는 기기만).

## 게임 룰

**목표:** 내 타일을 지키면서 상대의 타일을 모두 밝혀내세요. 마지막까지 남은 1명이 승리합니다.

**타일:** 흰색과 검은색 숫자 `0`~`11`이 1장씩, 조커가 색깔별로 1장씩 있습니다. 2~3인은 4장, 4인은 3장으로 시작합니다. 타일은 왼쪽부터 오름차순으로 놓이고, 숫자가 같으면 검은색이 왼쪽입니다.

**턴 진행**

1. 더미에서 타일 1장을 뽑습니다. 더미가 비었으면 건너뜁니다.
2. 상대의 숨김 타일 1장을 골라 숫자나 조커를 선언합니다.

| 결과 | 다음 행동 |
|---|---|
| ✅ **정답** | 상대 타일이 공개됩니다. 이어서 추리하거나 패스할 수 있습니다. |
| ❌ **오답 또는 시간 초과** | 이번 턴에 뽑은 타일이 공개되고 턴이 끝납니다. 뽑은 타일이 없으면 공개할 내 타일을 직접 고릅니다. |

**조커:** 받은 뒤 5초 안에 위장할 숫자를 고르면 그 자리에 놓입니다. 고르지 않으면 자동으로 정해집니다.

## 로컬 실행

Node.js 22를 권장합니다(CI 기준).

```bash
git clone https://github.com/elkeipy/DaVinciCode_Coda.git
cd DaVinciCode_Coda/davinci-code-web
npm install
npm run dev
```

<http://localhost:5173>을 열면 됩니다. 게임 서버는 3001번 포트에서 함께 실행됩니다. 혼자 테스트할 때는 시크릿 창을 하나 더 열어 두 번째 플레이어로 접속하세요.

| 명령 | 설명 |
|---|---|
| `npm test` | 게임 룰·서버·화면 단위 테스트 (Vitest) |
| `npm run test:e2e` | 브라우저 테스트 (Playwright). 처음 한 번은 `client` 폴더에서 `npx playwright install chromium` 필요 |
| `npm run build` | 전체 빌드 |

## 기술 구성

```text
davinci-code-web/
├── client/   React · Vite · Tailwind CSS · Zustand   → GitHub Pages
├── server/   Node.js · Express · Socket.io           → Render
└── shared/   공용 타입과 게임 룰
```

<details>
<summary><b>배포 정보</b></summary>

<br>

| 대상 | URL |
|---|---|
| 클라이언트 | https://elkeipy.github.io/DaVinciCode_Coda/ |
| API | https://davincicode-coda.onrender.com |
| 상태 확인 | https://davincicode-coda.onrender.com/health |

| 환경 변수 | 위치 | 값 |
|---|---|---|
| `CLIENT_ORIGIN` | 서버 | `https://elkeipy.github.io,http://localhost:5173` |
| `VITE_SOCKET_URL` | 클라이언트 빌드 | `https://davincicode-coda.onrender.com` |

자세한 절차는 [배포 계획](DeployPlan.md)과 [배포 작업 기록](AI-Sessions/wiki/dev-tasks/deploy-render-pages.md)에 있습니다.

</details>

## 알려진 제한

- 방과 게임 상태는 메모리에만 저장되어 서버가 재시작되면 사라집니다.
- 게임 중 한 명이라도 나가면 그 게임은 중단됩니다. 연결이 끊긴 경우도 서버가 알아차리기 전에 복구되지 않으면 중단되고, 돌아오면 같은 방에서 다시 시작할 수 있습니다.
- 연결이 끊긴 지 5분이 지나면 닉네임을 다시 입력해야 합니다.
- 이미 시작한 방에는 들어갈 수 없습니다.

## 문서

| 문서 | 내용 |
|---|---|
| [프로젝트 위키](AI-Sessions/wiki/projects/project-davinci-code.md) | 프로젝트 맥락 진입점 |
| [게임 룰 상세](AI-Sessions/wiki/concepts/game-rules.md) | 룰 정의와 구현 메모 |
| [개발 계획](FirstPlan.md) · [진행률](PROGRESS.md) | 요구사항과 구현 현황 |
| [변경 이력](CHANGELOG.md) | 버전별 변경 내용 |
| [위키 색인](index.md) | 전체 문서 목록 |

---

<div align="center">

**이제 추리할 차례입니다.**

### [▶ 지금 플레이하기](https://elkeipy.github.io/DaVinciCode_Coda/)

</div>
