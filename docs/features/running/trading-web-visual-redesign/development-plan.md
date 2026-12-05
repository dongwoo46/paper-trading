# Development Plan — trading-web visual redesign

> devkit v0.48.0 · Tech Planner 산출물. 기반: `feature-spec.md` · 다음: `state.md` + `steps/step-N.md`

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| 기능 | `trading-web-visual-redesign` |
| 기반 feature-spec | `docs/features/running/trading-web-visual-redesign/feature-spec.md` (2026-08-17 confirmed) |
| 작성자 | Codex |
| 날짜 | 2026-08-17 |
| tier | T1 · 반자동 |
| 대상 repo / 브랜치 | `frontend/trading-web` / 신규 전용 feature branch |
| 기준 commit | `902982e` |
| 상태 | in-review |

## 1. 구현 가능성 판단

| 항목 | 값 |
|---|---|
| feature-spec 준비됨? | ready · doc-quality 100/100 |
| 막힌 ASK | none |
| **판정** | 🟡 일부 조건부 |
| 코멘트 | 코드 구현은 전부 가능하다. 실제 화면을 보며 증분 조정하려면 현재 비활성인 Browser 실행면을 첫 시각 증분 전에 연결해야 한다. |

| 부분 | 가능? | 필요한 선행 작업 |
|---|---|---|
| spacing·radius·surface 계약 | 🟢 가능 | 기존 `index.css` 의미 토큰과 shadcn 프리미티브 확장 |
| 앱 셸·내비게이션·홈 재구성 | 🟢 가능 | 기존 route·navigation SSoT·모바일 focus 계약 재사용 |
| 10개 업무 화면 구조 변경 | 🟢 가능 | 기존 API·query·계산 로직을 그대로 두고 presentation hierarchy만 변경 |
| 쉬운 UX와 단계적 노출 | 🟢 가능 | 기존 Tabs·Card·Alert·Skeleton과 공용 workspace 조합 사용 |
| 데스크톱·모바일 시각 루프 | 🟡 조건부 | 인앱 Browser 또는 연결된 Chrome 실행면 필요 |

## 2. 아키텍처·통합 결정

| 결정 | 선택 | 근거 | 기각한 대안 |
|---|---|---|---|
| 시각 계약 SSoT | `index.css`에 density·spacing·radius·shell 토큰을 정의하고 shadcn·공용 조합이 소비 | 현재 토큰 SSoT와 UI_GUIDE 계약을 유지하면서 화면별 임의 값 확산 차단 | 각 페이지의 Tailwind 숫자만 개별 조정 — 다시 drift |
| 공용 화면 골격 | `WorkspacePage`·`WorkspaceSection`·`WorkspaceToolbar`와 갱신된 `PageHeader`로 페이지 계층 고정 | 같은 역할의 여백·표면·행동 위치를 한 번에 통일 | 11개 페이지에 동일 className 복사 |
| 셸 | 56px 유틸리티 TopBar, 248px 데스크톱 Sidebar, 모바일 drawer, 넓은 작업면 | 72px/280px보다 데이터 작업 공간을 늘리면서 기존 접근성 동작 보존 | 아이콘 전용 rail — 초보 사용자에게 메뉴 의미가 불명확 |
| 표면 계층 | 배경 → 무테 workspace section → 경계가 필요한 Card/Table 순서 | 모든 섹션을 카드로 감싸는 중첩 상자와 과도한 radius 제거 | 카드 수만 늘리는 대시보드형 UI |
| 행동 계층 | 대표 행동 1개를 header/toolbar에 두고 보조 행동은 Tabs·section action·상세 영역으로 이동 | 사용자가 다음 행동을 빠르게 찾고 고급 기능은 필요할 때만 사용 | 모든 버튼과 필터를 첫 화면에 동등 노출 |
| 화면 재구성 | route·query·API·도메인 계산은 유지하고 JSX composition과 presentation만 변경 | 금융·서버 계약 회귀 없이 UX 구조를 크게 바꿀 수 있음 | API·도메인까지 동시에 재설계 — 범위와 위험 과대 |
| 반응형 | desktop 2-pane은 `lg`, mobile은 1-column·핵심 우선·표 가로 스크롤 | 기존 1024px 경계와 focus/inert 테스트 재사용 | 별도 모바일 route 또는 기능 축소 |
| 검증 | 구조 계약 테스트 + Testing Library + 실제 1440px/390px 캡처 | 간격 규칙과 사용자 흐름을 각각 결정적·시각적으로 증명 | 소스 검사만으로 시각 완료 주장 |

## 3. 바꿀 파일·모듈

| 경로 / 모듈 | 변경 종류 | 목적 | 위험 |
|---|---|---|---|
| `src/app/styles/index.css` | 수정 | density·spacing·radius·shell 의미 토큰과 기본 표면 계약 | 높음 |
| `docs/UI_GUIDE.md` | 수정 | 데이터 밀도·쉬운 UX·spacing/radius 사용 규칙 SSoT | 중간 |
| `src/shared/ui/shadcn/*` | 수정 최소화 | Card·Button·Table이 새 토큰을 일관되게 소비 | 중간 |
| `src/shared/ui/PageHeader.tsx` | 수정 | compact header·대표 행동·상태 계층 | 중간 |
| `src/shared/ui/Workspace*.tsx` | 신설 | 페이지·section·toolbar 공용 골격 | 중간 |
| `src/App.tsx`, `Sidebar.tsx`, `TopBar.tsx` | 수정 | 작업 공간 중심 셸과 반응형 내비게이션 | 높음 |
| `src/pages/home/ui/HomePage.tsx` | 수정 | 핵심 작업 우선 홈과 전체 도구 디렉터리 | 높음 |
| 계좌·주문·포트폴리오 pages/features | 수정 | 대표 거래 흐름과 결과 우선 구조 | 높음 |
| 실시간·히스토리·매크로 pages/features | 수정 | 데이터 수집 흐름과 상태 피드백 단순화 | 높음 |
| 통합 차트·차트 분석 pages/features | 수정 | 심볼 선택→분석→상세의 단계적 작업면 | 높음 |
| 세금·거래 일지 pages/features | 수정 | 선택→요약→상세의 일관된 정보 계층 | 중간 |
| 관련 `*.test.tsx`, design contract tests | 수정·신설 | spacing/radius·행동 계층·모바일 계약 증명 | 중간 |

삭제 대상은 없다. 기존 route·API·도메인 모듈도 변경하지 않는다.

## 4. 데이터·API 작업

| 항목 | 필요한 변경 | 소유 | 막는가? |
|---|---|---|---|
| 기존 page API/query | 없음 | frontend/backend | 아니오 |
| route path·lazy import | 없음 | frontend | 아니오 |
| 금융 계산·포맷 | 없음 | frontend/backend | 아니오 |
| 알림·SSE | 없음 | frontend | 아니오 |

## 5. 구현 순서 개요

1. 시각 검증 실행면 연결 후 spacing·radius·surface 계약과 공용 workspace 골격을 테스트 우선으로 고정
2. 앱 셸·내비게이션·TopBar·Home을 데이터 밀도형 작업 흐름으로 재구성
3. 계좌·주문·포트폴리오 화면을 대표 행동과 결과 우선 구조로 재구성
4. 실시간·히스토리·매크로 화면을 동일한 데이터 운영 흐름으로 재구성
5. 통합 차트·차트 분석 화면을 심볼 선택→핵심 결과→상세 분석 순으로 재구성
6. 세금·거래 일지와 전 화면 상태 카피·모바일 단계적 노출을 정리
7. 전체 회귀·접근성·desktop/mobile 시각 검증과 독립 리뷰를 수행

## 6. 테스트 계획

| 테스트 | 종류 | 명령 / 방법 | 기대 결과 |
|---|---|---|---|
| spacing·radius·surface 계약 | unit/static | Vitest design contract | 의미 토큰 존재, 공용 골격 사용, 금지된 shell 임의 값 0 |
| App·Sidebar·TopBar·Home | component/integration | Testing Library | 11 route 접근, 모바일 drawer/focus, 핵심 작업 우선 |
| 업무 화면 대표 흐름 | component/integration | 관련 page/feature tests | 대표 행동 1개 우선, 보조 기능 단계적 노출, 상태별 다음 행동 제공 |
| API·route·금융 계약 | static/diff | route/API import diff + 기존 tests | 경로·요청·계산 변경 없음 |
| 전체 회귀 | unit/integration | `npm test -- --run` | 전체 Vitest exit 0 |
| 코드 품질 | deterministic | `npm run lint`, `npm run build` | ESLint·TypeScript·Vite exit 0 |
| 데스크톱 | visual | Browser 1440×1000 캡처 | 밀도·계층·overflow·대표 행동 문제 없음 |
| 모바일 | visual/interaction | Browser 390×844 캡처·키보드 | 핵심 우선, drawer/focus, 표·차트 overflow 문제 없음 |

## 7. 도메인 제약 반영

| 차원 | 적용 | 구현·검증 방법 | review routing |
|---|---|---|---|
| 수치 무결성 | n | 계산·formatter·API response 렌더 파일의 로직 diff 금지 | 수치 로직 변경 신호면 중단 |
| 단위·기준치 | n | 기존 label·formatter 보존, 표시 구조만 이동 | 단위 변경 신호면 중단 |
| 결측·이상치 | n | 기존 상태 분기 유지, 문구와 위치만 단순화 | 정책 변경 신호면 중단 |
| 규제·표현 | n | paper-trading 내부 운영 UI 범위 | 외부 투자 권유 표현 발생 시 검토 |
| PHI | n | 관련 데이터 없음 | PHI 신호 발생 시 중단 |

## 8. 리스크·막힘

| ID | 리스크 / 막힘 | impact | 완화 / 필요한 결정 |
|---|---|---|---|
| RISK-01 | Browser 실행면 부재로 주관적 시각 품질을 증분 확인하지 못함 | 높음 | Step 1 전에 Browser 연결; 캡처 없이 시각 완료 주장 금지 |
| RISK-02 | 11개 화면 동시 변경으로 기존 기능 행동 회귀 | 높음 | 화면군별 수직 슬라이스, 기존 테스트 유지, route/API diff 검사 |
| RISK-03 | 고밀도가 다시 복잡한 UX로 변질 | 높음 | 대표 행동 1개·단계적 노출·쉬운 한글을 화면별 테스트 기준으로 고정 |
| RISK-04 | 차트 화면의 거대 컴포넌트에서 presentation 변경이 계산 로직을 건드림 | 높음 | JSX 컨테이너·className 경계만 변경하고 계산·adapter diff 금지 |
| RISK-05 | 공용 토큰 변경이 toast/dialog/table 등 전체 UI에 파급 | 중간 | 공용 primitive tests와 11 route smoke를 첫 단계부터 반복 |
| RISK-06 | 디자인 기준 이미지 부재 | 중간 | 확정 원칙을 계약으로 삼고 첫 shell 캡처를 사용자 체크포인트로 사용 |

## 9. 구현자에게 넘기기

**이것만 만들어라:**

- 데이터 밀도형 라이트 워크스테이션의 공통 spacing·radius·surface 계약
- 쉬운 한글, 대표 행동 1개, 단계적 노출을 적용한 앱 셸과 11개 화면
- 기존 route·API·금융 계산을 보존하는 presentation 구조 변경
- desktop/mobile 실제 캡처와 결정적 테스트 증거

**이건 하지 마라:**

- 다크 테마, 신규 API, 가짜 KPI, 인증·권한·차트 엔진·금융 계산 변경
- 화면마다 임의 spacing/radius를 새로 만드는 것
- 시각 검증 없이 완료로 처리하는 것

**이때는 멈추고 물어봐라:**

- 기존 API·route·금융 계산 변경 없이는 UX를 완성할 수 없는 충돌이 발견될 때
- Browser 실행면을 연결할 수 없어 첫 shell 시각 체크포인트를 만들지 못할 때
- 사용자 데이터 삭제·외부 발행·인증·권한 경계가 새로 생길 때
