# code-review — trading-web-shadcn-rebuild step-4 (원장 화면: 계좌·포지션, 주문)

범위: 변경분 (worktree 미커밋 변경 중 `frontend/trading-web/` 전부, 기준 HEAD `498543c`) · 프로필: consumer (rule-pointer 판정)

## 요약

- blocker 0 · should-fix 7 · nit 3. 병합 판정은 오케스트레이터가 `review-verdict` 로 계산합니다.
- 작성자 증거 인용: Node 26 `npm run build` 0 · `npm run lint` 0 · `npm test -- --run` 48개 파일 604개 통과(로그 step4-test-evidence.log). 전체 시험은 다시 돌리지 않았습니다.
- 회귀 시험 렌즈(`guards-fix`): 확인 불가(미커밋) — 변경이 커밋되지 않아 도구가 읽는 merge-base 범위가 비어 있습니다. 비시험 변경 대부분이 새 파일이라 커밋 뒤에 돌려도 `added-only` 쪽으로 나올 가능성이 큽니다.
- 뮤테이션 렌즈: probe 복사본에서 `mutation-run --base HEAD` 실행 → «뮤테이션 대상 없음 — 엔진을 띄우지 않음». 통과로 보지 않습니다(대상 판정 없음).
- 재사용 점검(`reuse-inventory --target`): money.ts·order-labels.ts·kpi-item.tsx 0건. use-order-submit.ts 2건·use-cancel-order.ts 1건 → `useOrderSubmit`↔`useCancelOrder` 는 F-09 로 올림, `send`↔`Send` 는 같은 파일 묶음 안의 타입 별칭이라 오탐.
- 타입 검사: 작성자의 `npm run build` 0 을 증거로 씀(따로 돌리지 않음).

## 1. 규칙 준수 (rule-pointer --list 가 돌려준 목록)

목록: ui-common(FE·AE24·EC1) · time(DT) · tests(TT) · common(CS·DD·AE18·AE21) · failure-handling(FH) · backend-api · always:dev-team. 파일 몇 개만 넣었을 때 `nextjs.md` 가 나왔는데, 의뢰문에 적힌 대로 Vite 앱에 대한 알려진 오지정이라 적용하지 않았습니다. `repo: true`·`broken`·`appliesTo` 행은 없습니다.

- FE31(측정 먼저): F-07.
- FE41(제출 뒤 입력 오류 표시): F-06.
- FE7(데이터·상수에서 나오는 값을 글자로 박지 않음): F-08.
- failure-handling FH1 diff 검사(주문 POST 의 멱등키): 통과 — `placeOrder` 가 `idempotencyKey` 를 싣고, 같은 내용으로 다시 보낼 때만 키를 재사용합니다. 서버가 같은 키에서 본문을 보지 않는 문제(`OrderCommandService.kt:51`)는 step-4 §8 에 백엔드 요구로 기록돼 있습니다(이 PR 범위 밖).
- time(DT1·DT3): 해당 없음. 이 백엔드는 `Instant`(`Z`)를 냅니다(`OrderResponse.kt:28` `createdAt: Instant`, `PositionResponse.kt:21`). 화면은 그 값을 보여 주기만 하고(`datetime.ts`), 저장하거나 응답으로 내보내지 않습니다. 그래서 «KST naive 응답» 이라는 전제가 성립하지 않습니다. 공백 표기는 화면 표시 문자열이라 DT3 의 대상(내보내는·저장하는 값)이 아닙니다.
- common 상시 줄(주석은 명사형 표지, 함수 40줄): 변경한 소스 주석에서 종결어미를 grep 했는데 0건이었습니다. 새 함수는 모두 40줄 이하입니다(가장 긴 `OrderForm` 이 40줄).
- backend-api AE24(오류는 `code`·상태로 분기): `fetchCurrentPrice` 가 상태 404 로 분기하므로 맞습니다.
- 앱 지침(`frontend/trading-web/CLAUDE.md`): 시험 밖 파일에서 `@/test/` 를 import 하는 곳 0건, `src/shared/api` 밖의 fetch 0건, RULE-03 금지 호출 없음(`Number.isNaN` 은 `Number(` 패턴이 아님).

## 2. 부작용

- `EXECUTION_INVALIDATION_ROOTS` 에 `["account-detail"]` 이 추가됐습니다. 체결 한 건마다 모든 계좌의 계좌 상세 쿼리가 무효화되지만, 다시 받는 건 활성 쿼리(선택 계좌)뿐이라 부하는 한 건입니다. 문제없음.
- `queryKeys.openOrders` 가 `["orders", id, "open"]` 이라 기존 `["orders"]` 무효화에 함께 걸립니다. 문제없음.
- `SELECTABLE_MODES` export, `DataRegion` 의 `actions`·`note` 추가: 기존 호출처는 넘기지 않으면 렌더가 같습니다(data-region.test 새 행).
- 서버 계약 불일치(F-03): 서버는 `ticker.trim().uppercase()`(`OrderController.kt:41`), 화면은 trim 만 합니다.

## 3. 버그·장애 위험

F-01 · F-02 · F-03 · F-04 · F-05 · F-06 (아래 표).

## 지적

| ID | file:line | 렌즈 | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신도 |
|---|---|---|---|---|---|---|---|---|
| F-01 | frontend/trading-web/src/features/order-form/order-form.tsx:28 | 정확성·문구 | label:failure-or-absence-reported-as-value | 성공 문구가 응답의 `orderStatus` 를 보지 않음. IOC/FOK 주문이 시세 없음·체결 조건 미충족이면 서버가 같은 트랜잭션에서 바로 취소하고(`OrderCommandService.kt:155-166` → `cancelOrder` 가 같은 엔티티를 `cancel()`) CANCELLED 주문을 돌려줌. 그래도 화면은 «주문이 접수되었습니다 (주문 번호 N)» 를 보이고 폼을 비움 → 사용자는 살아 있는 주문이 있다고 믿음. 상태가 PENDING·PARTIAL 이 아니면 «즉시 취소됨/거부됨» 으로 갈라 보여야 함 | should-fix | 이 변경 | 아니오 | 높음 |
| F-02 | frontend/trading-web/src/shared/api/orders.ts:90 | 정확성(경쟁) | label:precondition-check-missing | PENDING·PARTIAL 두 GET 을 병렬로 보내고 중복 제거 없이 이어 붙임. 두 요청 사이에 부분 체결이 나면 같은 주문이 두 목록에 다 실림 → `open-orders-table.tsx:86` 의 `key={order.orderId}` 중복(React 경고·행 재조정 오류), «미체결 N건» 이 1 많음. 순서가 반대면 그 주기 동안 주문이 목록에서 빠짐. 최소한 `orderId` 로 중복 제거(PARTIAL 쪽 우선) 필요 | should-fix | 이 변경 | 아니오 | 중간 |
| F-03 | frontend/trading-web/src/features/stock-header/symbol-picker.tsx:44 | 정확성·계약 | label:path-normalization-mismatch | 서버는 종목 코드를 `trim().uppercase()` 로 받는데(`OrderController.kt:41`) 화면은 trim 만 함. NASDAQ·NYSE·CRYPTO 에서 `aapl` 을 입력하면 시세 조회는 `/api/market/features/aapl` → 404 → «현재가 없음» 이 되고 시장가가 막힘. 주문은 서버에서 `AAPL` 로 접수되고, 헤더·확인 대화상자에는 `aapl` 이 보임. 고르는 시점에 대문자로 바꿔야 함 | should-fix | 이 변경 | 아니오 | 중간 |
| F-04 | frontend/trading-web/src/pages/order/order-page.tsx:15 | 정확성(상태 수명) | label:doc-claim-contradicts-code | `selection` 상태가 계좌 키 Fragment(`selected-account-gate.tsx:17`, 주석 «계좌가 바뀌면 본문 상태를 새로 시작») 밖에 있음. 계좌를 바꾸면 `SymbolPicker` 는 다시 마운트돼 입력이 비지만, 종목 헤더와 주문 폼은 이전 종목으로 계속 열려 있음 → 입력 칸은 빈 채 다른 종목 주문이 가능한 상태. `selection` 을 게이트 안(계좌 키 아래)으로 옮기거나, 피커가 현재 선택을 보여 줘야 함 | should-fix | 이 변경 | 아니오 | 높음 |
| F-05 | frontend/trading-web/src/features/open-orders/open-orders-region.tsx:33 | 정확성(표시) | label:failure-or-absence-reported-as-value | 폴링이 실패해 영역이 오류 상태가 돼도 TanStack 이 옛 `data` 를 들고 있어, 제목 옆 «미체결 N건» 이 오류 안내와 함께 남음(표는 숨겨짐). 실패한 동안 옛 건수를 현재 값처럼 보임. `query.status === "success"` 일 때만 보여야 함 | should-fix | 이 변경 | 아니오 | 중간 |
| F-06 | frontend/trading-web/src/features/order-form/use-order-form.ts:68 | 정확성·UX | FE41 | `validateDraft` 가 `errors.orderType` 을 만들지만 `OrderFields` 는 이 값을 어디에도 그리지 않음(`order-fields.tsx:124-153`). 시세가 있는 종목에서 시장가를 고른 뒤 다른 종목을 조회하면, 새 시세를 받는 동안 `explainMarketBlocked` 가 false 라서 «주문 확인» 을 눌러도 아무 일도, 아무 안내도 없음. 셀렉트는 비활성 옵션(시장가)을 고른 채로 남음 | should-fix | 이 변경 | 아니오 | 중간 |
| F-07 | frontend/trading-web/src/features/account-summary/asset-overview-region.tsx:36 | 규칙 | FE31 | 측정 근거 없이 `useMemo` 를 씀(최대 1년치 행을 한 번 reduce). FE31 은 profiler·측정 수치 없는 `useMemo` 를 위반으로 정함. 렌더 중 바로 계산하면 됨 | should-fix | 이 변경 | 아니오 | 높음 |
| F-08 | frontend/trading-web/src/features/open-orders/open-orders-region.tsx:32 | 규칙 | FE7 | 보조 문구 «5초마다 자동 갱신» 이 `POLL_INTERVAL_MS = 5000`(`use-open-orders.ts:6`)과 따로 박혀 있어, 간격을 바꾸면 화면 문구가 틀어짐. 상수에서 만들어야 함 | nit | 이 변경 | 아니오 | 높음 |
| F-09 | frontend/trading-web/src/features/open-orders/use-cancel-order.ts:8 | 재사용 | label:duplicated-logic-diverges | 연타 막기 ref + `mutate(...onSettled 로 해제)` + `accountLedgerKeys` 무효화가 `use-order-submit.ts:13-40` 과 거의 같은 모양(reuse-inventory 가 `[활용 가능]` 으로 표시). 한쪽만 고치면 동작이 갈라짐. 공통 훅 하나로 묶을 수 있음 | nit | 이 변경 | 아니오 | 중간 |
| F-10 | frontend/trading-web/src/shared/lib/money.ts:11 | 단순화 | label:duplicated-logic-diverges | `formatWonSigned`·`formatAmount` 가 `+` 부호 붙이는 규칙을 각자 다시 만듦. `formatDecimal` 에는 이미 `signed` 옵션이 있음(`decimal.ts:17,148`). `formatWon` 에 같은 옵션을 주면 두 군데 중복이 사라짐 | nit | 이 변경 | 아니오 | 중간 |

## 후속 후보(이번 회차 밖)

- `asset-overview-region.tsx:50`: 두 쿼리가 모두 실패하면 «다시 시도» 는 잔고만 다시 받음. 계좌 상세는 한 번 더 눌러야 다시 받음.
- `reconciliation-region.tsx:56`: 로컬 수량을 대사 시점의 값이 아니라 지금의 포지션 쿼리에서 읽음. 포지션 쿼리가 실패·로딩 중이면 «로컬에만» 행의 로컬 수량이 «-» 로 보임.
- `cancel-order-dialog.tsx:35`: 대화상자를 연 뒤 폴링으로 부분 체결이 반영돼도 연 시점의 수량을 그대로 보임.
