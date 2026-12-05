# step-4 QA (test-design) — 계좌·포지션, 주문

- 대상: worktree `frontend/trading-web/` 미커밋 변경 (step-4)
- 기준: steps/step-4.md §4 · development-plan §6 · feature-spec EDGE-01~09 · 루트 CLAUDE.md Financial Safety
- 탐색 시험: `/private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/5352fd26-5704-4a77-8a59-229d4114fa78/scratchpad/qa-step4/` (레포 밖, 레포 안 파일 0개 — 레포 밖 설정 `vitest.qa.config.mts` + `node_modules` 심볼릭 링크로 실행)
- 실행: `cd frontend/trading-web && npx vitest run --config <scratch>/qa-step4/vitest.qa.config.mts <파일> --silent=false --reporter=verbose` (Node v26, 파일 단위만)
- 작성자 전체 스위트는 다시 돌리지 않음

## 지적

### F1. 미체결 두 요청 사이 상태가 바뀌면 같은 주문이 두 줄 — should-fix
- 위치: `src/shared/api/orders.ts:84-91` (`fetchOpenOrders`, PENDING·PARTIAL 병렬 요청을 그냥 이어 붙임) → `src/features/open-orders/open-orders-table.tsx:86` (`key={order.orderId}` 중복)
- 재현: PENDING 응답과 PARTIAL 응답에 같은 `orderId: 7`(두 요청 사이 부분 체결) → `open-orders-probe.test.tsx` 1번
- 출력: `[probe] dup rows=2 count=미체결 2건 dupKeyWarn=true` (React 같은 key 경고)
- 출처: 이번 변경 · 회귀: 신규 · 확신: 동작 높음 / 실제 빈도 중간(5초마다 두 번 병렬 읽기, 부분 체결이 그 사이에 끼면 발생)
- 근거: label:concurrency-ordering, §6 6행(«미체결 N건» 이 서버 값과 일치해야 함)

### F2. 화면이 다시 그려지면 멱등키가 버려짐 — 응답 유실 뒤 재제출이 새 키(EDGE-01) — should-fix
- 위치: `src/features/order-form/use-order-submit.ts:16-17` (`lastAttempt`·`isSending` 이 마운트마다 새 ref) + `src/features/selected-account/selected-account-gate.tsx:17` (계좌가 바뀌면 `key` 로 본문 재마운트)
- 재현 A (응답 유실): POST 가 `TypeError("Failed to fetch")` → «서버에 연결하지 못했습니다» → 계좌 1→2→1 → 같은 내용 재제출
  - 출력: `[probe] lost-switch sameKey=false` (대조군 — 같은 화면 «다시 시도»: `lost-retry sameKey=true`)
- 재현 B (제출 중): «주문 접수» 직후, `isPending` 이 다시 그려지기 전에 Escape → 대화상자 닫힘 → 계좌 1→2→1 → 같은 주문 재제출
  - 출력(2회 모두 같음): `A-now-doc dialogOpenAfterEsc=false comboAccessible=true` → `pending-switch posts=2 sameKey=false firstStillPending=true`
  - 원인: `order-confirm-dialog.tsx:27` 가 닫힘을 렌더 시점 `isPending` 으로만 막음(진행 중 ref 는 안 봄)
  - 대조: «접수 중…» 이 보인 뒤에는 Escape 로 안 닫히고 계좌 선택도 가려짐(`B-wait-doc dialogOpenAfterEsc=true comboAccessible=false`)
- 영향: 첫 요청이 서버에 닿았다면 같은 주문이 다른 키로 두 번 접수됨(돈이 걸린 중복)
- 출처: 이번 변경 · 회귀: 신규 · 확신: 동작 높음(2/2 재현) / A 의 실제 빈도 중간, B 는 낮음(창이 한 매크로태스크). /accounts 로 갔다 /orders 로 와도 같은 원인일 것으로 추정(안 돌림)
- 근거: feature-spec EDGE-01 «키는 폼 초기화 때만 새로 만든다», RULE-04, 루트 CLAUDE.md «All order execution flows must be idempotent». 재마운트를 «폼 초기화» 로 볼지는 사람 판단 여지 있음

### F3. 수량·가격 자릿수 상한 없음 — 서버 열 scale(8·4)을 넘는 값이 그대로 감 — should-fix(판단 필요)
- 위치: `src/features/order-form/order-draft.ts:26-34` (`^\d+(\.\d+)?$` 만 검사)
- 출력(`input-probe.log`): `"1.000…0001"(41자리 소수) → 그대로`, `"9"×40 → 그대로`, `"0.000…0001"(31자리) → 그대로`
- 서버 쪽: `PlaceOrderRequest` `@DecimalMin("0.00000001")` 뿐, 열은 `Order.kt:77` `quantity precision 20 scale 8`, 지정가 scale 4(`OrderSignal.kt:85` 같은 계열)
- 추정(안 돌림 — 실서버 없음): 소수 9자리 수량·5자리 가격은 PostgreSQL NUMERIC 이 저장 때 조용히 반올림, 21자리 이상 정수는 DB 오류(500)
- 출처: 이번 변경(클라이언트) + 기존 백엔드 · 회귀: 신규 · 확신: 클라이언트 동작 높음 / 반올림 결과 중간
- 근거: 루트 CLAUDE.md «Never mutate financial state implicitly», label:input-precision. v3 §11 은 호가단위 검증만 API 대기로 뺐고 자릿수 상한은 어디에도 없음 → 규칙을 지어내지 않고 사람 결정으로 넘김
- 함께 판단 필요: KOSPI 종목에 `0.5` 같은 소수 수량을 받음(`fraction-qty "0.5" → "0.5"`). 규칙 없음

### F4. 취소 대화상자가 사라진 주문을 계속 붙잡음 — nit
- 위치: `src/features/open-orders/open-orders-region.tsx:16` (`target` 이 주문 스냅샷)
- 재현: 7번 취소 대화상자 열기 → 체결 SSE 로 목록 갱신, 7번이 사라짐(«미체결 주문이 없습니다») → 대화상자 그대로 → «주문 취소하기»
- 출력: `row-gone dialogStillOpen=true` → `deleteSent=1` → 409 «다른 요청과 충돌했습니다…» + «다시 시도»(누르면 같은 DELETE 다시)
- 출처: 이번 변경 · 회귀: 신규 · 확신: 높음 · 서버가 막아 금전 피해는 없음
- 근거: label:stale-target

### F5. 전각 숫자·`.5`·`1,000` 에 «0보다 큰 수량을 입력하세요» — nit
- 위치: `order-draft.ts:39-41`
- 출력: `"１０" → null`, `"١٠" → null`, `".5" → null`, `"5." → null`, `"1,000" → null`
- 거부 자체는 맞음(값을 바꾸지 않는 원칙). 문구가 원인(형식)을 말하지 않음
- 출처: 이번 변경 · 확신: 높음 · 근거: label:input-locale

### F6. 같은 값이 다른 표기면 새 키(`71000` vs `71000.000`) — nit
- 위치: `order-draft.ts:79-89` (`payloadSignature` 가 정규화 문자열 비교, 끝자리 0 은 남김)
- 출력: `sig007=[…,"7","71000"] sig7=[…,"7","71000.000"]` — 앞자리 0 은 같아짐(`"007" → "7"`), 끝 0 은 다름
- 응답 유실 뒤 같은 가격을 다르게 다시 쳐서 재시도하면 새 키 → F2 와 같은 중복 위험(빈도 낮음)
- 출처: 이번 변경 · 확신: 높음 · 근거: EDGE-01

### F7. 시험 자체의 빈틈 — nit
1. EDGE-01 시험이 «응답 유실» 대신 HTTP 500 으로 흉내냄: `order-form.test.tsx:243-269`. 실제 유실(fetch 거부)도 같은 키인 건 탐색 시험 대조군으로 확인(`lost-retry sameKey=true`)
2. «미체결 한쪽만 실패» 시험 없음(`open-orders.test.tsx:145` 은 두 요청 다 실패). 탐색 시험으로 동작은 맞음 확인: `one-side-fail retryGets=2`, 다시 시도 뒤 표
3. 「안 덮인다」 단언이 고정 50ms 대기 뒤 부재 확인: `reconciliation.test.tsx:94`, `open-orders.test.tsx:275`, `account-page.test.tsx:351`. 늦은 반영이 50ms 넘게 걸리면 깨진 코드도 초록(되돌림 실험은 미커밋 변경이라 안 함)
- 근거: label:async-wait, tests TT(빈 단언 바닥)

## 확인해서 문제 없던 것 (증거 있음)
- 가짜 타이머: `open-orders.test.tsx:167` 한 곳, `setInterval` 만 가짜, afterEach(22행)에서 원복. 폴링 주기 5000 → +2 단언은 1초·10초로 바꾸면 깨지는 모양
- 대사 조회 중 계좌 전환: `recon-switch signalPresent=true abortedAfterSwitch=true` → 돌아오면 `leakedOldResult=false buttonDisabled=false balanceCalls=1`
- 계좌 없음·LIVE 만 있음(/orders·/accounts 둘 다): `status=0`, 계좌별 요청 0, 입력 칸 0. 잡힌 호출은 셸의 `/api/kis/ws/health` 뿐(탐색 시험 정규식 오탐이라 4건 «실패» 로 찍혔지만 내용은 통과)
- 입력: 앞자리 0 정규화(`"007" → "7"`, `"0007.5000" → "7.5000"`), 공백·NBSP·U+3000 앞뒤 제거, 내부 공백 거부, 긴 소수 반올림 없음
- 제출 중 «접수 중…» 이 보인 뒤에는 모달이 계좌 선택을 가림

## EDGE 대조
| EDGE | 기존 시험 | 이번 QA |
|---|---|---|
| 01 | 있음(500 흉내) | F2 빈틈, F6 |
| 03 | 있음(포지션·미체결) | 대사 전환도 확인 |
| 04 · 06 · 08 | 있음 | 추가 지적 없음 |
| 09 | 클래스·열 수만 | 실제 폭은 사람 몫 그대로 |
| 02 · 05 · 07 | step-3 / 해당 없음 | 범위 밖 |

## 실행 기록
| 파일 | 결과 | 로그 |
|---|---|---|
| input-probe.test.ts | 16 통과 · 1 «실패»(서명이 끝 0 에서 갈림 = F6 관찰) | qa-step4/input-probe.log |
| open-orders-probe.test.tsx | F1·F4 재현, 한쪽 실패 통과 | qa-step4/integration-probe.log |
| switch-probe.test.tsx | F2 A·B 재현, 대조군 통과 | qa-step4/integration-probe.log, pending-modal-probe-1.log, -2.log |
| recon-probe.test.tsx | 통과 | qa-step4/integration-probe.log |
| no-account-probe.test.tsx | 내용 통과(정규식 오탐) | qa-step4/no-account-probe.log |
- 레포 안에 둔 탐색 파일: 0개(처음 `src/__qa_probe__/` 복사 시도는 쓰기 범위 훅이 거부해 아무것도 생기지 않음)
