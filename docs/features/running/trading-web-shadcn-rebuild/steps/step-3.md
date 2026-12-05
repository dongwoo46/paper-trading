# Step 3 — 공통 셸

> 구현 step 하나. state.md 로드맵의 3행에 대응합니다. 계획 블록(1~4)은 착수 전, 기록 블록(5~8)은 진행 중 순서대로 채웁니다.
> 막힘·변경은 §8 에 적고, 새 step 이 필요하면 state.md 변경 이력에 올립니다.

---

## 0. Metadata

| Field | Value |
|---|---|
| Step | 3 |
| Title | 공통 셸 |
| Feature | trading-web-shadcn-rebuild |
| Based on | development-plan §5-3, D7·D8·D10·D14, §6 2·8행·EDGE-02·EDGE-03, §8-1 RISK-07, §8-3 AS-05·AS-06, screen-spec-v3 §1·§2, 리뷰 panel.md P5 |
| Status | done |
| Owner | Maker |

---

**━━ Plan block (착수 전) ━━**

## 1. Goal and scope  (plan)

- Builds: 화면 7개가 들어갈 공통 틀. 라우팅, 좌측 내비(그룹·상태 점), 상단 바(계좌 선택·데이터 기준 점), 체결 SSE·토스트, 테마, 768px 미만 서랍, 4상태 영역 틀.
- 리뷰 후속 P5 를 함께 반영: 화면에 보이는 오류 원문(`rawMessage`)에서 계좌번호 형식·토큰 모양을 가린다(사용자 선택 2026-11-15 «P5만 함께»).
- Scope (where this step stops): 각 화면 경로는 화면 제목만 렌더하는 자리 컴포넌트(«준비 중» 같은 문구 없음, v3 §0 원칙 1). 화면 본문·영역 데이터는 step 4~6 몫. 알림 패널은 API 대기(v3 §2-6·§11)라 만들지 않는다. 엔진 요약 칩(3단계)·승인 대기 배지(5단계) 없음.
- 범위 밖: P1(main.test 간헐 실패)·P2(float 검사 우회)는 findings 에 남은 별건(사용자 선택 2026-11-15).

---

## 2. Approach (how, in what order)  (plan)

1. 시험 먼저: 아래 §4 기준마다 Red 를 확인한 뒤 구현.
2. 의존성: TanStack Query 5, react-router(정확 버전, `--save-exact`, Node 20 엔진 확인 — D12). shadcn 프리미티브는 `npx shadcn add` 로 추가(D15 생성물 검사 통과 확인).
3. 계층(D7): `src/app`(providers·router·shell) → `src/pages/*`(자리 컴포넌트) → `src/shared`. API 호출은 `src/shared/api` 한 곳(`requestJson`), 계좌 목록·KIS WS 상태·구독 상태 엔드포인트 디코더를 여기에 추가.
4. 라우트 7개와 내비 그룹 순서(v3 §1): 홈 / 투자(계좌·포지션, 주문, 거래 내역) / 성과(포트폴리오·성과) / 연동·데이터(브로커 연동, 수집 현황·구독 관리). 서비스명 «Paper Trading», 부제 «투자 실험실».
5. 계좌 선택(D8): `GET /api/v1/accounts`, 항목 = 계좌명 + 모드 배지(`LOCAL`/`KIS 모의`). `KIS_LIVE`·`UPBIT_LIVE` 는 제외(AS-06). 선택 계좌는 context + localStorage(try/catch). Query 키에 accountId 포함(EDGE-03).
6. 상태 점: 브로커 연동 = `GET /api/kis/ws/health`(v3 §2-2), 수집 현황 = `GET /api/subscriptions/status` 응답 성공·실패(가정, §8). 폴링 10초(FLAG-07·AS-06).
7. 체결 SSE: `EventSource('/api/v1/executions/stream')`. 수신 → 토스트(최대 5개·자동 닫힘, v3 §2-7) + 주문·포지션 Query 무효화. 오류 후 5초 안에 재연결 안 되면 «끊김»(AS-05), 데이터 기준 점에 반영(v3 §2-4). 이벤트 디코더는 문자열 금액 그대로(§4-1 19행).
8. 4상태 영역 틀(`src/shared/ui`): 제목 유지 + 본문 자리에 로딩·빈·에러(«다시 시도» → 재요청)·정상. 에러는 D14 사용자 문구 + 접은 원문(P5 가림 적용).
9. 테마(기존 `theme-provider` 재사용)·좁은 폭 서랍(ESC 닫기·포커스 이동)·내비 접기.

---

## 3. Dependencies  (plan)

- Previous step: step-2 (경계 계층, 커밋 `7b906ed`·`52331d6`·`e8bacfe`)
- Prerequisites: 새 의존성이 Node 20 엔진과 맞을 것(아니면 멈추고 보고, D12)

---

## 4. Completion criteria  (plan)

- [x] 라우트 7개·내비 그룹 순서·서비스명이 v3 §1·§2 와 일치(렌더 시험)
- [x] 계좌 선택: LIVE 계좌 제외, 선택 유지, 계좌 전환 중 옛 응답이 새 화면을 덮지 않음(EDGE-03 시험)
- [x] 체결 SSE: 토스트 최대 5개, 무효화 호출, 오류 후 5초 유예 뒤 «끊김»(EDGE-02 시험, 가짜 타이머)
- [x] 4상태 틀: 로딩·빈·에러(다시 시도 재요청)·정상 시험(§6 2행)
- [x] P5: 오류 원문 속 계좌번호 형식·토큰 모양 가림 golden 시험
- [x] 서랍 ESC 닫기·포커스 이동, 테마 선택 유지, axe-core 위반 0(색 대비 제외)
- [x] 소스 검사 시험(float·D15·목업 금지) 통과, 시험 밖 `src/test/` import 0
- [x] `npm run build`·`npm run lint`·`npm test -- --run` 모두 0 종료(Node 20.19.0 포함)

---

**━━ Record block (진행 중 순서대로) ━━**

## 5. Work log  (record)

1. 의존성(모두 `--save-exact`): `@tanstack/react-query@5.107.1`, `react-router@7.18.5`, 개발용 `axe-core@4.14.0`·`@testing-library/dom@10.4.2`. react-router 최신 8.5.1 은 엔진 `>=22.22.0` 이라 Node 20(D12)과 충돌 → 7 계열 최신 7.18.5(엔진 `>=20.0.0`)로 고정(§8). shadcn 프리미티브는 `npx shadcn add sheet native-select badge skeleton` 으로 `src/shared/ui` 에 추가(D15 검사 통과). 서랍의 닫기 버튼 글자 «Close» 만 «닫기» 로 고침.
2. 시험 먼저, 층 순서대로: P5 가림(`redact` golden → `error.ts` 의 `clip` 이 자르기 전에 가림) → 엔드포인트 디코더 3종(`accounts`·`connection-status`·`execution-event`, 시험 fixture 는 백엔드 DTO 에서) → 4상태 틀(`DataRegion`·`ErrorNotice`) → 체결 SSE(`connectExecutionStream` 수명·5초 유예, `ExecutionStreamProvider` 토스트·무효화) → 선택 계좌(`SelectedAccountProvider`·`useAccountQuery`) → 내비 상태 점 훅 → 셸(라우트 7개·내비·상단 바·서랍·테마·접기) → `App`·`main` 시험 갱신. 각 묶음은 구현 없이 돌려 import 실패(Red)를 확인한 뒤 구현.
3. 계층(D7): `src/app`(App·routes·screens·providers·shell) → `src/pages/*`(자리 컴포넌트 7 + 길 잃음 안내 1) → `src/features/{execution-stream,selected-account,connection-status}` → `src/shared`. `src/shared/api` 에 `accounts`·`connection-status`·`execution-event`·`query-keys` 추가. 화면은 화면 제목 `h1` 만 렌더(«준비 중» 문구 없음). 알림 패널·엔진 칩·승인 배지 없음.
4. 상태 점 색은 새 토큰 `--signal-ok/warn/down`(D16 옛 이름 `--status-*` 가 금지 목록이라 피함).
5. 옛 골격 `src/pages/skeleton/`(step-1 산출물)은 셸로 대체되어 삭제(작업 트리 삭제만, 스테이지·커밋 안 함). `App.test`·`main.test` 는 홈 화면 기준으로 다시 씀.
6. 시험 도구 추가(`src/test/`): `stub-fetch`(경로별 응답·보류 응답), `fake-event-source`, `interact`(click·chooseOption·pressKey·eventually), `render-app`(셸 전체 + 가짜 백엔드), `fixtures/backend-responses`.
8. 리뷰 should-fix 9건(T1~T9, 사용자 결정 2026-11-15) 수정. 항목마다 실패 시험을 먼저 쓰고 Red 를 확인한 뒤 구현.
   - T1·T2: `redact.ts` 정규식 재작성. 키 이름 앞뒤 글자 허용(camelCase·합성 키)·이스케이프 JSON 따옴표·`Authorization: Basic`·`/` 포함 base64, 8자리 본번 단독·글자에 붙은 10자리. 경계값 golden(숫자 7·8·9·10자리, 문자열 31·32자) 추가.
   - T3: 셸 자체 쿼리(계좌 목록·상태 점 폴링 2개)의 키를 `query-keys.ts` 의 `SHELL_QUERY_ROOTS` 에 모으고 `use-latest-data-time.ts` 가 그 밖의 쿼리만 셈. 옛 셸 시험(계좌 쿼리가 시각을 올림)은 새 계약으로 고침.
   - T4: 선택 계좌 공급자에 `isRefreshFailed`(`query.isRefetchError`) 추가, 목록이 있으면 선택 상자를 유지하고 «계좌 목록을 갱신하지 못했습니다» + «다시 시도» 를 옆에 보조 표시.
   - T5·T7: `connect-execution-stream.ts` 가 오류 때마다 현재 연결을 닫고 3초 뒤 직접 재연결(예약은 하나만), `DataBasis` 의 «끊김» 옆에 «재연결 시도 중».
   - T6: `connectionStatus` 를 `decodeOneOf` 로 받아 브로커 점과 같은 판정(`dotFromStatuses`)을 수집 점에도 적용.
   - T8: `src/shared/lib/safe-storage.ts`(읽기 null·쓰기 무시, SecurityError·QuotaExceededError 만 낮춤) 신설, `ThemeProvider`·선택 계좌 저장소가 사용. 시험은 실제 앱 트리(`renderApp`)에 저장소 차단 대역(`storageFailure`)을 끼워 확인.
   - T9: 셸 시험(계좌 목록 «다시 시도» → 두 번째 요청·선택 상자 복귀)과 `DataRegion` + `useQuery` 시험(누르면 재요청). 두 «다시 시도» 의 `onClick` 을 끊는 변이로 3건 실패 확인(원복).
7. 변이 확인 2건: ThemeSelect 의 label 을 지우면 테마·axe 시험 4건 실패, `useAccountQuery` 키에서 accountId 를 빼면 EDGE-03 시험 실패(둘 다 원복).

---

## 6. Verification  (record)

| What | How it was checked | Result |
|---|---|---|
| Red 확인 | 묶음마다 구현 전 `npx vitest run <묶음>` | 전부 import 실패 또는 단언 실패(P5 는 `error.test` 4건 + `redact` 파일 실패) |
| 라우트 7개·내비 그룹 순서·서비스명 | `src/app/shell.test.tsx` 렌더 시험(`getByRole`) | 통과 |
| 계좌 선택·LIVE 제외·선택 유지·EDGE-03 | `selected-account.test.tsx`, `accounts.test.ts`, 셸 시험 | 통과(키에서 accountId 제거 변이 시 실패 확인) |
| 체결 SSE·토스트 5개·4.5초 닫힘·무효화·5초 유예 뒤 «끊김» | `connect-execution-stream.test.ts`(가짜 타이머), `execution-stream-provider.test.tsx`, 셸 시험 | 통과 |
| 4상태 틀 | `data-region.test.tsx` | 통과(로딩·빈·에러 재요청·정상·원문 접힘) |
| P5 golden | `redact.test.ts`(계좌번호·JWT·Bearer·키=값·불투명 문자열·멱등), `error.test.ts`, `data-region.test.tsx` | 통과 |
| 서랍 ESC·포커스, 테마 유지, axe-core 위반 0(색 대비 제외) | `shell.test.tsx` | 통과(label 제거 변이 시 axe 시험 실패 확인) |
| 소스 검사(float·D15·`src/test` import) | `src/test/guards` | 통과, 허용 목록 2개 파일 밖 float 변환 0건 |
| 전체 시험 | `npm test -- --run` (Node 26) 5회 | 5회 모두 0 종료, 29개 파일 · 362 통과 (step-2 는 20개 파일 252) |
| build | `npm run build` (Node 26) | 0 종료 |
| lint | `npm run lint` (Node 26) | 0 종료 |
| Node 20.19.0 | vitest 5회 · `tsc -b` · `eslint .` · `vite build` | vitest 5회 모두 0 종료(29개 파일 · 362 통과), tsc·eslint·vite build 모두 0 종료 |
| T1·T2 redact | `redact.test.ts`(키 변형 9·Basic·base64·본번·경계값·멱등) | Red 15건 → 통과. 구분자 없는 200KB 입력 7종 모두 1.5초 미만(첫 구현은 60초, 키 앞뒤 글자 수 상한 40 으로 고침) |
| T3 | `use-latest-data-time.test.tsx`, 셸 시험 | Red 2건 → 통과 |
| T4 | 셸 시험(갱신 실패에도 선택 상자·배지·전환 유지) | Red → 통과 |
| T5·T7 | `connect-execution-stream.test.ts`(오류 시 닫고 3초 뒤 재연결, 5초 유예 안에 열림, 예약 1개), 셸 시험(«재연결 시도 중») | Red 2건(+셸 1건) → 통과 |
| T6 | `use-connection-status.test.tsx`(수집 점 5경우), `connection-status.test.ts` | Red 5건 → 통과 |
| T8 | `safe-storage.test.ts`, 셸 시험(`security-error`·`null` 각각 그려짐·계좌 선택·테마 적용) | Red 4건 → 통과 |
| T9 | 셸 시험·`data-region.test.tsx` | 이미 동작하는 경로라 Red 없음, 변이(onClick 끊기)로 3건 실패 확인 후 원복 |
| 수정 뒤 전체 | `npm run build`·`npm run lint`·`npm test -- --run` (Node 26) | 모두 0 종료, 31개 파일 · 410 통과(3회) |
| T8 짝 시험 추가 뒤 전체(메인 세션 재실행) | `npm run build`·`npm run lint`·`npm test -- --run` (Node 26) | 모두 0 종료, 31개 파일 · 414 통과. Node 20 재실행은 안 함(시험 파일 1개 추가뿐) |
| 수정 뒤 Node 20.19.0 | vitest 3회·`tsc -b`·`eslint .`·`vite build` | vitest 3회 모두 0 종료(31개 파일 · 410 통과), 나머지 0 종료 |
| 함수 길이 | 새 소스의 최상위 함수·클래스 줄 수 | 40줄 초과는 `ExecutionStreamConnection` 클래스 하나(메서드는 모두 짧음) |

---

## 7. Result  (record)

- Done: 공통 셸(라우트 7개 자리 컴포넌트, 좌측 내비 그룹·상태 점·접기, 상단 바 계좌 선택·데이터 기준 점·새로고침·테마, 768px 미만 서랍), 체결 SSE 토스트·쿼리 무효화·끊김 표시, 4상태 영역 틀, 오류 원문 가림(P5). 화면 본문은 step 4~6 몫.
- Changed files / PR: 커밋 안 함(메인 세션 검토 후 커밋). 변경 목록은 보고에 기록.

---

## 8. Problems found  (record)

| Problem | How it was handled |
|---|---|
| 수집 현황 상태 점의 출처가 계획에 없음 | 처음 가정(응답 성공=정상)은 리뷰 T6 으로 폐기: `modes[].connectionStatus` 로 판정(DISCONNECTED 오류, RECONNECTING·빈 목록 주의, 요청 실패 오류, 전부 CONNECTED 정상) |
| react-router 최신 8.5.1 의 엔진이 `>=22.22.0` 이라 CI Node 20(D12)과 충돌 | 계획은 «정확 버전»만 정하고 주 버전을 정하지 않음 → 7 계열 최신 7.18.5(엔진 `>=20.0.0`)로 고정. 8 로 올리려면 CI Node 상향(사람 결정) 필요 |
| 백엔드 응답 대조(§4-1): 계좌 `GET /api/v1/accounts`, KIS WS `GET /api/kis/ws/health`, 구독 `GET /api/subscriptions/status`, SSE `execution` 이벤트 | DTO 소스(`AccountResponse.kt`·`KisWsHealthController.kt`·`SubscriptionStatusController.kt`·`ExecutionSseEvent.kt`·`ExecutionSseRegistry.kt`)와 계획이 일치. 어긋남 없음 |
| `src/main.test.tsx` 가 화면이 보이자마자 끝나 셸의 뒤늦은 효과(체결 스트림 연결·테마 적용)가 afterEach 의 전역 대역 해제와 겹침: Node 20 에서 처리 안 된 오류 4건으로 종료 코드 1(step-2 §8 의 P1 과 같은 원인) | 이 파일은 내가 다시 쓰는 중이라 같은 파일 안에서만 고침: 연결 생성·`light` 클래스까지 기다린 뒤 끝냄. 5회 연속(Node 26·20 각각) 통과. P1 의 나머지(다른 시험 파일)는 범위 밖 그대로 |
| 시험 도구 선택: `@testing-library/dom` 추가 | panel P8(역할 쿼리 권고)에 맞춰 새 시험은 `getByRole` 사용. 기존 step-1·2 시험(`querySelector`)은 건드리지 않음 |

리뷰 수정(T1~T9) 결정·가정:

| 항목 | 택한 방식과 근거 |
|---|---|
| T5 SSE 유예 | 택함: 오류가 나면 브라우저 자체 재연결(CONNECTING)·포기(CLOSED) 구분 없이 연결을 닫고 3초 뒤 직접 새로 연다. 유예(5초)는 그대로. 근거: 브라우저 기본 재연결 지연은 Firefox 5초·Chrome 약 3초로 환경마다 달라 유예와 겹칠 수 있음(실측 못 함, 문서 기억). 직접 재연결이면 첫 시도가 3초 뒤라 유예 안에 열림. 기각: 유예만 늘리기(진짜 장애를 늦게 알림). 한계: 서버가 300초마다 끊을 때 약 3초 공백(브라우저 기본과 비슷), 서버가 계속 죽어 있으면 3초마다 재요청 |
| T7 보조 글자 | 재시도는 중단 전까지 계속되므로 «끊김» 이면 항상 «재연결 시도 중» 을 붙임(상태 값을 따로 늘리지 않음) |
| T3 기준 시각 | 옵트아웃 방식: 셸 자체 쿼리 3개(계좌 목록·두 상태 폴링) 키만 `SHELL_QUERY_ROOTS` 로 뺌. 근거: 계좌별 화면 쿼리 외에 step 6 의 브로커·수집 화면 쿼리도 자동으로 세어짐(메타 옵트인은 새 화면이 빠뜨리기 쉬움). 주의: step 6 에서 같은 키(`kisWsHealth`)를 화면 데이터로도 쓰면 그 응답은 시각에 안 잡힘 |
| T4 | `status` 는 그대로 두고 `isRefreshFailed` 만 추가. 목록 요청이 처음부터 실패한 경우만 선택 상자를 오류 문구로 바꿈. 데이터 없이 error 인 `useAccountQuery` 의 `DataRegion` 연결은 step 4 몫 |
| T6 | `connectionStatus` 를 열거형(`CONNECTED`·`DISCONNECTED`·`RECONNECTING`, 백엔드 `WsConnectionStatus.kt`)으로 엄격히 디코드: 모르는 값은 응답 형식 오류 → 수집 점 오류 |
| T8 | `QuotaExceededError` 도 같은 도우미에서 «저장만 안 됨» 으로 낮춤(리뷰 nit T17 이 함께 해소됨). 그 밖의 예외는 던짐. `ThemeProvider` 의 `storage` 이벤트 처리기가 전역 저장소를 비교하는 한 줄은 그대로(차단 환경에서는 이벤트가 오지 않음) |
| T1 | 비밀 키 이름 목록: `token`·`secret`·`password`·`passwd`·`credential`·`app/api/approval/access/private` + `key`(앞뒤 글자 허용). `Authorization: Basic` 은 머리말이 있을 때만(일반 문장의 «Basic» 보존). `/` 포함 불투명 문자열은 대문자·소문자·숫자를 모두 요구(경로 `/api/v1/accounts/...` 와 구분). 키 앞뒤 글자는 각 40자까지(정규식 2차 시간 방지) |
| T2 | 8자리는 앞뒤가 숫자가 아니면 모두 `12****78` 로 가림(글자·밑줄에 붙어도). 9자리는 그대로, 10자리 이상은 `********`. 날짜 `2026-11-15` 는 보존되나 붙여 쓴 `20261115` 는 가려짐(과가림 허용) |

가정(사소·되돌리기 쉬움, 필요하면 바꿀 수 있음):

| 항목 | 가정 | 근거 |
|---|---|---|
| 라우트 경로 | `/` 홈, `/accounts`, `/orders`, `/history`, `/performance`, `/broker`, `/collector`. 그 밖은 «페이지를 찾을 수 없습니다» + 홈 링크(7개 밖의 안내 화면 1개) | v3 §1 에 경로 지정 없음 |
| 선택 계좌 초기값 | 저장된 선택이 목록에 없으면 목록의 첫 계좌, 목록이 비면 «계좌 없음» | 계획에 초기값 규칙 없음. 저장소가 `SecurityError` 로 막히면 선택만 새로고침 때 사라짐(그 밖의 예외는 던짐) |
| 거래 모드 | 문자열로 받아 `LOCAL`·`KIS_PAPER` 만 통과, 모르는 값(`TOSS_LIVE` 등)은 오류 없이 제외 | AS-06, 새 모드 하나가 목록 전체를 막지 않게 |
| 계좌 항목 모양 | «계좌명 · 모드» 글자 + 선택 계좌의 모드 배지 | 기본 `<select>` 옵션은 배지를 못 담음. shadcn `native-select` 사용(시험·접근성이 단순) |
| 브로커·수집 점 | 연결 보고 없음(빈 목록)=주의, `DISCONNECTED` 포함=오류, `RECONNECTING` 포함=주의, 전부 `CONNECTED`=정상, 요청 실패=오류, 응답 대기=확인 중 | v3 §2-2(정상/주의/오류)의 구체 규칙 없음 |
| 폴링 | 상태 점 두 요청 10초(FLAG-07·AS-06). 주문 폴링은 주문 화면(step 4) 몫 | 계획 §2-6 |
| 데이터 기준 시각 | 셸 자체 쿼리를 뺀 쿼리 캐시에서 가장 최근 응답 시각을 «데이터 HH:MM:SS 기준»(브라우저 현지 시각)으로, 점·글자는 체결 SSE 상태(연결 중·실시간·재연결 중·끊김). 수동 «새로고침» = 모든 쿼리 무효화(v2 §1-9) | v3 §2-4 는 시각·점 유지만 지정 |
| 체결 SSE | 오류 직후 «재연결 중», 5초 안에 열리지 않으면 «끊김» + «재연결 시도 중»(재시도는 계속). 오류마다 3초 뒤 직접 새 연결(T5) | AS-05, 재시도 간격은 임의 |
| 토스트 | 기존 목록 §177 표기(매수·매도 체결, 종목명 없으면 코드, 수량 @ 가격, 주문 번호, KRW «원»·그 밖 «$»), 4.5초 닫힘, 최대 5개. 해석 못 할 이벤트는 «체결 알림을 해석하지 못했습니다» 토스트 + 무효화는 그대로 | 조용한 버림 금지 |
| 무효화 | 체결 수신 시 키 앞부분 `["orders"]`·`["positions"]` 로 모든 계좌분 무효화(활성 구독만 다시 받음) | 이벤트에 계좌 ID 없음(RISK-07) |
| P5 가림 범위 | `NNNNNNNN-NN` → AS-01 마스킹, 10자리 이상 숫자열(하이픈 포함) → `********`, JWT·`Bearer`·`token/appkey/secret/api-key/password` 키=값·글자+숫자 섞인 32자 이상 문자열 → `********`. 자르기 전에 가림. 과가림은 허용(날짜·짧은 번호는 보존) | 계획에 패턴 목록 없음 |
| 새 토큰 | `--signal-ok/warn/down`(값은 임시) | D16, 옛 `--status-*` 이름 금지 |

후속 제안(이번 범위 밖): 계층 역방향 import 검사·`fetch(` 호출이 `http.ts` 밖이면 실패하는 소스 검사(D7), 알림 패널 API 가 생기면 상단 바에 추가, 새로고침 버튼의 «진행 중» 표시는 사람 화면 확인 때 점검.
