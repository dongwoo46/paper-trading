# 코드 리뷰 — trading-web step-3 공통 셸 (미커밋 작업 트리, HEAD 9d23dfd 대비)

- 범위: `frontend/trading-web/**` 변경분(추적 11개 + 신규 58개, `frontend/trading-web/CLAUDE.md` 제외). 영향 범위는 `http.ts`(normalizeApiError 호출부), 백엔드 `ExecutionSseRegistry.kt`·`ExecutionSseController.kt`(SSE 계약), TanStack `query-core`(오류 상태·결과 객체) 까지 확인.
- 프로필: consumer (rule-pointer `profile:consumer`) — 1. 규칙 준수 2. 부작용 3. 버그·장애 위험 순.
- 점검 목록(rule-pointer --list): `rules/dev-team/tests.md` · `nextjs.md` · `ui-common.md` · `time.md` · `backend-api.md` · `common.md` · `always:dev-team`. repo 자체 규칙 행 없음. diffChecks 0, linterCovered 0.
- 작성자 증거 사용: build 0 · lint 0 · `npm test -- --run` 29개 파일 362 통과(전체 스위트 재실행 안 함).
- 뮤테이션 렌즈: 확인 불가(뮤테이션) — `mutation-run --base HEAD` 가 «뮤테이션 대상 없음»(exit 4). 변경이 미커밋이라 범위 계산에 안 잡힌 것으로 보임. 커밋 뒤 `redact.ts`·`connect-execution-stream.ts`·`error.ts` 로 다시 돌릴 것.

## 지적 표

| ID | file:line | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신도 | 재현 |
|---|---|---|---|---|---|---|---|---|
| R1 | frontend/trading-web/src/shared/lib/redact.ts:10 | label:regex-gate-false-negative | KEY_VALUE 가 `\b` + 밑줄 표기만 봐서 camelCase·합성 키를 놓침: `{"accessToken":"abc123short"}`·`refreshToken=xyZ9876qwe`·`clientSecret: s3cr3tVal`·`id_token=abc123` 이 그대로 나감. 또 OPAQUE(13행) 문자 집합에 `/` 가 없어 표준 base64 비밀(`a1B2…H8/i9J0…T0==`)과 `Authorization: Basic dXNl…` 도 그대로. Kotlin·Jackson 응답·data class toString 은 camelCase 가 기본이라 RULE-11(비밀값 표시 금지)의 가장 흔한 꼴이 빠짐 | should-fix | 이 변경 | n | 높음(정규식 복제본으로 출력 확인) | redact 정규식 6개를 그대로 옮긴 스크립트에 위 입력을 넣으면 입력 = 출력 |
| R2 | frontend/trading-web/src/shared/lib/redact.ts:11 | label:regex-gate-false-negative | 계좌번호는 `NNNNNNNN-NN`·하이픈 포함 10자리 이상만 가림. 8자리 계좌 본번만 있는 꼴(`계좌 12345678 조회 실패`·`CANO=12345678 ACNT_PRDT_CD=01`)과 글자·밑줄에 붙은 10자리(`acct_1234567801`, 12행 lookbehind `[\w*]`)는 그대로 노출. 백엔드는 본번(`accountNumber`, KIS `CANO`)과 상품코드를 따로 들고 다님(`KisAccountBalanceAdapter.kt`·`"$accountNumber-$accountProductCode"`)이라 8자리 단독이 메시지에 실릴 수 있음 | should-fix | 이 변경 | n | 중간(누락은 확인, 실제 메시지 발생은 미확인) | 위와 같은 스크립트, 입력 = 출력 |
| R3 | frontend/trading-web/src/app/shell/account-select.tsx:26 | label:required-state-not-designed | TanStack v5 는 백그라운드 재조회 실패 때 데이터를 둔 채 `status: "error"`(query-core `query.js:522-533`, `...state`). 창 포커스 재조회(기본 켜짐, retry 1)가 두 번 실패하면 계좌 선택이 «계좌 목록을 불러오지 못했습니다»로 바뀌는데 `selectedAccountId`(provider 39·46행)는 그대로 살아 화면들은 그 계좌로 계속 조회함 — 어느 계좌를 보는지·전환 수단이 사라짐. 같은 `status` 를 받는 `DataRegion`(step 4~6)도 멀쩡한 데이터를 오류로 덮게 됨 | should-fix | 이 변경 | n | 중상 | 계좌 목록 성공 뒤 `/api/v1/accounts` 를 500 으로 바꾸고 `queryClient.refetchQueries({queryKey:["accounts"]})` → 선택 상자 사라짐 |
| R4 | frontend/trading-web/src/app/shell/use-latest-data-time.ts:9 | label:metric-measures-wrong-scope | «데이터 HH:MM:SS 기준»이 캐시 전체 최댓값이라 10초 폴링하는 연결 상태 두 쿼리(collector-api)가 늘 끌어올림. trading-api 가 죽어 주문·포지션이 몇 분째 실패·묵은 상태여도 기준 시각은 10초 안쪽으로 보여 신선하다고 오인시킴. 가정(§8)은 적혀 있으나 이 결과는 적혀 있지 않음 — 화면 데이터 키(계좌별 키 등)만 세거나 상태 폴링 키를 빼야 함 | should-fix | 이 변경 | n | 중간 | 셸 시험에서 계좌 쿼리를 계속 실패시키고 10초 진행 → 기준 시각이 갱신됨 |
| R5 | frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts:18 | label:env-or-local-state-assumed | 5초 유예가 Firefox 의 EventSource 기본 재연결 지연(5000ms)과 같음. 서버는 `retry:` 를 안 보냄(`ExecutionSseRegistry.kt:33-37`)이고 emitter 는 300초마다 끝남(`ExecutionSseController.kt:25`) → Firefox 는 오류 뒤 5초+왕복 뒤에야 open 이 와 유예 타이머가 먼저 터져 5분마다 «끊김»·빨간 점이 깜빡임(AS-05 가 막으려던 바로 그 경우). 오류(CONNECTING) 때 즉시 닫고 새로 열거나 유예를 브라우저 지연보다 길게 | should-fix | 이 변경 | n | 중간(브라우저 기본값은 문서 기억, 실측 안 함) | Firefox 에서 300초 대기 |
| R6 | frontend/trading-web/src/features/execution-stream/execution-stream-provider.tsx:41 | label:redundant-work-per-item | 체결 한 건마다 `invalidateQueries` 기본 `cancelRefetch: true` 로 진행 중 조회를 끊고 다시 시작 → 체결 N건 몰림(전략 일괄 체결)에 주문·포지션 요청 2N 회 시작·N-1 회 중단. `cancelRefetch: false` 또는 짧게 모아 한 번 | nit | 이 변경 | n | 중상 | - |
| R7 | frontend/trading-web/src/features/selected-account/selected-account-provider.tsx:54 | label:redundant-work-per-item | `useMemo` 의존성에 `query` 를 넣었는데 useQuery 결과는 렌더마다 새 Proxy(`queryObserver.js:175-180` trackResult) → 메모가 한 번도 안 맞아 계좌 쿼리의 fetchStatus 변화마다 모든 소비자(계좌 선택·useAccountQuery 화면) 재렌더. `query.status`·`query.error`·`query.refetch` 로 바꾸면 됨 | nit | 이 변경 | n | 높음 | - |
| R8 | frontend/trading-web/src/app/shell/use-latest-data-time.ts:8 | label:redundant-work-per-item | subscribe 화살표가 렌더마다 새로 생겨 useSyncExternalStore 가 렌더마다 구독 해제·재구독. 캐시 이벤트가 잦아 DataBasis 가 자주 그려지는 자리. `useCallback`(cache 의존) | nit | 이 변경 | n | 높음 | - |
| R9 | frontend/trading-web/src/features/execution-stream/toast-region.tsx:24 | FE9 | `z-[60]` 임의 z-index(FE9: z-index 는 토큰만). 서랍(z-50) 위에 올리려는 값이면 토큰으로 | nit | 이 변경 | n | 중간 | - |
| R10 | frontend/trading-web/src/shared/ui/error-notice.tsx:1 | FE26 | 공용 UI 가 API 오류 클래스 `ApiError` 를 직접 import(FE26: 공용 컴포넌트는 특정 API 타입을 import 하지 않음). `userMessage`·`rawMessage` 를 props 로 받는 꼴이면 경계가 깔끔. ApiError 가 범용 오류 형이라 위반 정도는 약함 | nit | 이 변경 | n | 낮음 | - |

## 1. 규칙 준수

- R1·R2(RULE-11·P5 가림 누락), R9(FE9), R10(FE26).
- 계층(D7·FSD): `shared → features/app/pages`, `features → app/pages`, `pages → app` 역방향 import 0건(grep). 시험 밖 `@/test/` import 0건.
- 금융 값 float: 새 비시험 소스에 `Number(`·`parseFloat`·`toFixed`·`Math.` 0건. 체결 이벤트 금액·수량·수수료는 `decodeDecimal` → 문자열, 토스트는 `formatWon`·`formatDecimal`(산술 없음).
- 비밀값·계좌번호: localStorage 에는 내부 계좌 ID 만, 토스트에는 종목·수량·가격·주문 번호만. 화면 원문 경로는 `ErrorNotice` ← `ApiError.rawMessage` 하나이고 `clip` 이 자르기 전에 가림 — 경로는 맞고 패턴 누락이 R1·R2.
- CLAUDE.md(루트·`frontend/trading-web`): 인용 가능한 명백한 위반 없음.

## 2. 부작용

- R6·R7·R8.
- `error.ts` `clip` 변경은 모든 `rawMessage` 에 적용(의도대로). 호출부는 `http.ts` `errorFromResponse` 하나, `decodeApiError` 는 경로 문구만이라 가림 불필요(DecodeError 는 받은 형만 적음).
- 삭제된 `pages/skeleton/*` 는 셸로 대체, 지키던 불변식(main 영역 1개·h1)은 `App.test`·`shell.test` 가 다시 봄.

## 3. 버그·장애 위험

- R3·R4·R5.
- 타이머·언마운트 정리: `stop()` 이 유예·재연결 타이머를 지우고 현재 소스를 닫음, `useToastList` 언마운트 때 모든 타이머 정리, StrictMode 두 번 실행 때 앞 연결 닫힘 — 누수 못 찾음. 상한 5개로 밀려난 토스트의 타이머는 남았다가 빈 dismiss 를 한 번 부름(무해).
- EDGE-03: 계좌별 키에 accountId, 계좌 미정이면 `enabled: false` — 옛 응답 덮어쓰기 경로 못 찾음.

## 머지 판정 요약

- blocker 0건 · should-fix 5건(R1~R5) · nit 5건. 확정은 `review-verdict` 로.
