# step-6 코드 리뷰 (trading-web-shadcn-rebuild)

- 대상: HEAD 347043e 대비 미커밋 변경(추적 수정 16 · 미추적 신규 36, 제외 목록 4건 뺌)
- 프로필: consumer (rule-pointer --list) — 순서 1. 규칙 준수 2. 부작용 3. 버그·장애 위험
- 적용 규칙(--list): rules/dev-team/common.md · nextjs.md(Vite 앱이라 해당 조항 없음) · ui-common.md · tests.md · time.md · always:dev-team. diffChecks 행 0, linterCovered 0, broken·appliesTo·repo 행 없음
- 작성자 시험 증거 채택: Node 26 build 0 · eslint 0 · 76개 파일 1130 통과(메인 세션). 전체 재실행 안 함
- 뮤테이션 렌즈: 확인 불가(뮤테이션) — StrykerJS 미설치(node_modules/@stryker-mutator 없음), 변경이 미커밋이라 --base 비교 대상도 없음

## 1. 규칙 준수

| # | file:line | 렌즈 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신 | 근거 조항 | 재현 |
|---|---|---|---|---|---|---|---|---|---|
| R1 | frontend/trading-web/src/pages/collector/subscription-manager.test.tsx:682-686 | 시험 | 늦은 KIS 카탈로그 응답을 풀어 준 뒤 실제 시간 30ms 만 기다리고 «없다» 를 단언. 부하가 걸려 30ms 안에 다시 그려지지 않으면 결함이 있어도 통과(부정 단언이라 실패 쪽이 아니라 거짓 초록 쪽으로 흔들림) | nit | 이 step | 아니오 | 중 | TT16 | 해당 시험에서 30을 0으로 바꿔도 통과하는지 보면 단언이 렌더를 기다리지 않음을 확인 |
| R2 | frontend/trading-web/src/features/subscription-manager/use-source-data.ts:26 · subscription-summary.tsx:24 · features/collector-health/use-collector-health.ts:32,37 · features/broker-status/broker-status-region.tsx:27 | 재사용 | `queryKeys.subscriptionStatus`·`kisWsHealth` 의 `useQuery({queryKey, queryFn})` 를 새 파일 4곳에 또 복사(기존 use-connection-status·connection-summary-region 포함 6곳). 한 곳의 queryFn·디코더가 달라지면 같은 키에 다른 데이터가 섞임. shared/api 에 `queryOptions` 한 벌(예: `subscriptionStatusQuery`)을 두고 각자 `refetchInterval` 만 덧붙이는 꼴이 맞음 | nit | 이 step | 아니오 | 높음 | CS1 · FE1 | - |
| R3 | frontend/trading-web/src/features/subscription-manager/use-catalog-actions.ts:72 · shared/api/query-keys.ts:49-53 | 단순화 | 동기화 무효화가 `subscriptionInvalidationRoots(...)[1]` 처럼 배열 순서에 기댐 — 순서가 바뀌면 카탈로그 대신 목록을 무효화. 또 `subscriptionInvalidationRoots` 가 `"subscription-list"`·`"subscription-catalog"` 글자를 `queryKeys` 와 따로 다시 씀(같은 파일 `accountLedgerKeys` 는 `queryKeys` 를 씀) | nit | 이 step | 아니오 | 높음 | label:hardcoded-value-not-ssot | - |
| R4 | frontend/trading-web/src/features/subscription-manager/use-subscription-change.ts:26 | 관례 | 주석 «…구독 상태를 다시 받는다.» 가 종결어미 문장 | nit | 이 step | 아니오 | 높음 | C12 | - |

- 기록된 순서 위반(§8 8행): 화면 3종·`formatElapsedMs`·`change-outcome` 은 구현 전 Red 를 직접 못 보고 되돌리기·변이로 후행 확인. 작성자가 이미 기록했으므로 지적 행으로 세지 않음(TT33).
- 금융·비밀값: 금액(`cashBalance`·`marketValue`)은 `decodeDecimal` → `formatAmount` 로 원문 표시, 산술 없음. 새 코드의 `%` 연산은 경과 시간(`formatElapsedMs`)·폴링 초뿐. 계좌번호는 `maskAccountNumber`, 입력 칸·토큰 표시 없음. 위반 없음.

## 2. 부작용

| # | file:line | 렌즈 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신 | 근거 조항 | 재현 |
|---|---|---|---|---|---|---|---|---|---|
| S1 | frontend/trading-web/src/features/subscription-manager/subscription-manager.tsx:32 · features/execution-stream/toast-region.tsx:27 | 정확성(UI) | 두 번째 `ToastRegion` 을 띄우는데 앱 전체에 이미 체결 알림 영역(execution-stream-provider.tsx:56)이 같은 `fixed right-4 bottom-4 z-[60]` 에 있음. 구독 관리 중 체결이 들어오면 두 스택이 같은 자리에 겹쳐 한쪽이 다른 쪽을 가림. 영역을 둘로 늘리기보다 provider 의 `push` 를 컨텍스트로 내보내 한 스택에 쌓는 편이 근본 | should-fix | 이 step | 예(체결 토스트 가림) | 중상 | label:required-state-not-designed | /collector 구독 관리에서 구독 실행 직후 체결 SSE 1건 수신 → 두 토스트가 같은 좌표 |

- 확인 후 문제 없음: `KisWsHealth`·`KisBalance` 디코더가 필드 2개씩 더 요구 → 내비 점·홈 요약·대사 E 도 같은 디코더를 씀. 백엔드 `KisAccountBalanceResult.cashBalance/marketValue` 는 non-null BigDecimal, ws health 의 두 필드도 DTO 에 있음(작성자 대조) → 깨지지 않음. `ToastTone` 에 `neutral` 추가 → `Record<ToastTone,…>` 쓰는 곳은 `TONE_CLASS` 하나뿐이고 갱신됨. 홈 상태 글자 표 이동은 같은 글자.

## 3. 버그·장애 위험

| # | file:line | 렌즈 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신 | 근거 조항 | 재현 |
|---|---|---|---|---|---|---|---|---|---|
| B1 | frontend/trading-web/src/features/subscription-manager/subscription-manager.tsx:16 | 정확성 | `resolveMode` 가 고른 값이 없으면 `modes[0]`. 서버는 모드를 알파벳순으로 줌(`SubscriptionStatusService.kt:36` `normalizedModes().sorted()`) → paper·live 둘 다 켜진 환경에서 KIS 구독 관리가 기본으로 **live**(실계좌 WebSocket) 를 잡음. 또 처음엔 `DEFAULT_KIS_MODE`(paper)로 시작했다가 상태가 오면 `kis:live` 로 키가 바뀌어 패널이 다시 마운트(로딩 중 친 검색어 사라짐, paper 카탈로그·목록 요청 헛수고). use-source-data.ts:7 주석 «같은 모드로 시작해 키가 바뀌지 않게 함» 과도 어긋남. `modes.includes(DEFAULT_KIS_MODE)` 면 paper 를 먼저 고르면 됨. 시험은 paper 한 모드로만 돌아 못 잡음 | should-fix | 이 step | 아니오 | 높음 | label:doc-claim-contradicts-code | 구독 상태 fixture 를 `{live},{paper}` 로 주고 KIS 소스 → 모드 칸 값 `live`, 카탈로그 요청 `mode=live` |
| B2 | frontend/trading-web/src/pages/collector/collector-page.tsx:19-24 · features/subscription-manager/use-catalog-actions.ts:41-57 | 정확성 | Base UI `Tabs.Panel` 은 `keepMounted` 기본 false 라 «수집 현황» 탭으로 가면 `SubscriptionManager` 가 언마운트. 실행 중 표시(`running`·`busy` ref)·일봉 결과(`outcome`)·구독 토스트가 모두 사라지고, 돌아오면 «작업» 메뉴가 다시 열려 같은 provider 의 일봉 일괄 수집(서버는 동기 `def` 라 계속 도는 중)을 한 번 더 보낼 수 있음. 계획 §2 5항 «끝날 때까지 실행 중 표시» 가 탭 전환 한 번에 깨짐. 작업 상태를 탭 위(CollectorPage)로 올리거나 해당 패널에 `keepMounted` | should-fix | 이 step | 아니오 | 높음 | label:required-state-not-designed | pykrx 일봉 수집 확인 → 응답 보류 중 «수집 현황» 탭 → «구독 관리» 복귀 → «작업» 활성, 두 번째 POST 나감 |
| B3 | frontend/trading-web/src/features/subscription-manager/catalog-region.tsx:47,54 · catalog-controls.tsx:58 | 정확성 | 시장 필터가 검색 뒤에도 남는데 선택지는 새 결과에서 다시 뽑음. 예: «KOSDAQ» 고른 뒤 KOSPI 만 나오는 검색 → 선택지에서 KOSDAQ 이 사라져 React 가 `<select>` 를 첫 항목 «전체» 로 보이게 하지만 실제 필터는 KOSDAQ 이라 «조건에 맞는 항목이 없습니다». 이미 보이는 «전체» 를 다시 골라도 change 이벤트가 안 나 풀리지 않음. 렌더 때 `markets.includes(filter.market) ? filter.market : ""` 로 유효 필터를 계산하면 됨 | should-fix | 이 step | 아니오 | 중상 | FE15 | 시장 KOSDAQ 선택 → KOSPI 만 오는 검색어로 «검색» → 표 비고 선택 칸은 «전체» |
| B4 | frontend/trading-web/src/features/subscription-manager/subscribed-region.tsx:28,44-45 · source-panel.tsx:124 | 정확성(UI) | KIS 구독 중 목록의 이름·시장을 **지금 검색한** 카탈로그 결과(최대 500건)에서 찾음. 왼쪽에서 «005930» 을 검색하면 오른쪽 목록의 다른 종목 이름이 전부 «-» 로 바뀌고, 검색 로딩 중에도 사라짐. 오른쪽 목록이 왼쪽 검색에 따라 흔들림 | nit | 이 step | 아니오 | 높음 | label:failure-or-absence-reported-as-value | KIS 에서 구독 중 2종목 → 한 종목 코드로 검색 → 다른 종목 이름 «-» |
| B5 | frontend/trading-web/src/features/subscription-manager/use-subscription-change.ts:44,57 | 정확성 | 성공 뒤 `invalidateQueries` 를 기다리지 않고 `inFlight` 를 풀어, 목록·카탈로그가 다시 오기 전까지 그 행은 «미구독» + 활성 «구독» 버튼. 그 사이 누르면 두 번째 POST(서버는 `already_added` 로 멱등)와 «구독했습니다» 토스트가 한 번 더 나옴. `await Promise.all(invalidate…)` 뒤 해제하면 «연타 POST 1» 이 응답 뒤 구간까지 지켜짐 | nit | 이 step | 아니오 | 중 | label:precondition-check-missing | 카탈로그 응답을 보류시킨 채 구독 성공 → 같은 «구독» 다시 클릭 → POST 2건 |

- 반증 뒤 뺀 후보: 일봉 수집이 게이트웨이 502·504 를 «실패» 로 단정한다는 후보 — 배포 프록시 설정이 레포에 없고 Vite 개발 프록시는 응답 제한 시간이 없어 지금 경로에서 재현 근거 없음. ingest 실패율 0 나눗셈 — 서버가 `received == 0L` 이면 0.0 으로 막음. KIS 구독 상태 문자열 — `SubscriptionChangeStatus` enum 과 성공·실패 표가 일치.

## 머지 판정

blocker 0 · should-fix 4(S1·B1·B2·B3) · nit 6. blocker 가 없어 막지는 않지만, B1(기본 live 모드)·B2(탭 전환으로 실행 중 보호가 풀림)는 이 step 안에서 고치길 권합니다. 나머지는 고칠지 후속으로 넘길지 사람 결정.
