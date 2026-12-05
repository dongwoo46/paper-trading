# 리뷰 패널 — step-4 원장 화면 (HEAD 498543c 대비 미커밋 변경, frontend/trading-web/**)

> 2026-11-15 · 코드(code-reviewer) · 정합(spec-reviewer) · QA(tester) · 멱등성 렌즈(domain-expert) — 사람 선택 «변경분 합동 + 멱등성 렌즈»
> 건수: 코드 10 · 정합 13 · QA 7 · 멱등성 8 = 38 → 중복 제거 후 31
> step-3 패널(T1~T21)은 git `046b780` 판에 있음. 이번 ID 는 L 로 시작
> 작성자 시험 증거: 메인 세션 Node 26 build 0 · lint 0 · 48개 파일 604 통과(리뷰어는 전체 스위트 재실행 안 함)

## Findings

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 출처 에이전트 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| L1 | frontend/trading-web/src/features/order-form/use-order-submit.ts:32 | 실패 뒤 내용을 바꾸면 새 멱등키 — 명세 EDGE-01 «키는 폼 초기화 때만 새로»와 다름. 응답 유실·502/504·제출 중 Esc 뒤 계좌 왕복 등 «접수 여부 모름» 상태에서 고쳐 내면 주문 2건(QA 재현 2/2) | blocker | 이 변경 | n | 정합+QA+멱등성 | label:required-state-not-designed |
| L2 | frontend/trading-web/src/features/stock-header/symbol-picker.tsx:32 | 종목 선택이 자유 입력 — 명세(v2 §5-1·계획 §1)는 목록 선택. §8 의 «목록 API 없음»은 사실과 다름(`/api/symbols/kr`, `/api/yfinance/symbols/search` 있음). 없는 종목·틀린 시장 조합이 POST 까지 감. 사람 결정 2026-11-15: 국내·해외 탭 + 전체 목록 + 검색 좁히기 | blocker | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L3 | frontend/trading-web/src/shared/api/orders.ts:90 | 미체결 PENDING·PARTIAL 두 요청을 그냥 합쳐 사이에 부분 체결이 나면 같은 주문 두 줄(같은 React key)·«미체결 N건» 틀림, 반대 순서면 한 주기 누락(QA 재현) | should-fix | 이 변경 | n | 코드+QA+정합 | label:concurrent-write-conflict |
| L4 | frontend/trading-web/src/features/order-form/order-form.tsx:28 | IOC/FOK 를 서버가 즉시 CANCELLED 로 돌려줘도 «주문이 접수되었습니다» | should-fix | 이 변경 | n | 코드 | label:failure-or-absence-reported-as-value |
| L5 | frontend/trading-web/src/shared/api/http.ts:68 | 2xx 응답 해독 실패(=이미 접수)를 실패로 보여 «다시 시도» 무한 실패, 내용 고치면 주문 추가. 실패 때 미체결 무효화 없음 | should-fix | 이 변경 | n | 멱등성 | label:failure-or-absence-reported-as-value |
| L6 | frontend/trading-web/src/shared/api/http.ts:44 | 주문 POST 에 제한 시간 없음, 진행 중 대화상자 못 닫아 새로고침 → 메모리 키 소실 → 같은 내용 재제출이 새 키 | should-fix | 이 변경 | n | 멱등성 | label:required-state-not-designed |
| L7 | frontend/trading-web/src/features/open-orders/use-cancel-order.ts:13 | 이미 체결·취소된 주문 취소 시 서버는 400(«취소 불가 상태»)인데 화면은 «요청 값을 확인해 주세요», «다시 시도»도 400. 시험 대역은 서버가 안 주는 409 로 흉내. 대화상자 열린 동안 대상이 목록에서 사라져도 그대로 | should-fix | 이 변경 | n | 멱등성+QA | label:failure-or-absence-reported-as-value |
| L8 | frontend/trading-web/src/features/order-form/order-form.test.tsx:221 | 같은 tick 연타를 막는 `isSending` ref 가 시험으로 고정 안 됨(POST·DELETE 둘 다, 비활성 뒤 클릭만 봄) | should-fix | 이 변경 | n | 멱등성 | TT1 |
| L9 | frontend/trading-web/src/features/order-form/order-draft.ts:26 | 수량·가격 자릿수 상한 없음(서버 수량 scale 8·지정가 scale 4). 사람 결정 2026-11-15: 서버 열에 맞춰 입력 오류 | should-fix | 이 변경 | n | QA | label:precondition-check-missing |
| L10 | frontend/trading-web/src/pages/order/order-page.tsx:15 | 선택 종목 상태가 계좌 게이트 밖이라 계좌 전환 뒤에도 헤더·폼이 이전 종목 | should-fix | 이 변경 | n | 코드 | label:doc-claim-contradicts-code |
| L11 | frontend/trading-web/src/features/order-form/use-order-form.ts:68 | `errors.orderType`(시장가 막힘)를 그리지 않아 새 시세 대기 중 «주문 확인» 이 무반응 | should-fix | 이 변경 | n | 코드 | FE41 |
| L12 | frontend/trading-web/src/features/stock-header/symbol-picker.tsx:44 | 서버는 티커를 대문자로 바꾸는데 화면은 공백만 제거 → `aapl` 시세 404·주문은 AAPL(L2 목록 선택으로 바뀌면 함께 해소) | should-fix | 이 변경 | n | 코드 | label:path-normalization-mismatch |
| L13 | frontend/trading-web/src/features/open-orders/open-orders-region.tsx:33 | 폴링 실패로 오류 상태인데 옛 데이터의 «미체결 N건» 이 오류 옆에 남음 | should-fix | 이 변경 | n | 코드 | label:failure-or-absence-reported-as-value |
| L14 | frontend/trading-web/src/shared/ui/data-region.tsx:1 | 영역 오류 시 받아 둔 표가 통째로 사라짐 — v2 §0-8·v3 §0-3 은 오류 줄을 위에 띄우고 나머지 유지(step-3 틀, 5초 폴링으로 드러남). 충돌: L13 과 반대 방향(아래 «충돌») | should-fix | 기존 | n | 정합 | label:required-state-not-designed |
| L15 | frontend/trading-web/src/features/order-form/order-form.tsx:1 | 주문 폼에 가용 예수금·매도 주문가능수량 없음(계획 §1 승인 항목, §11·§8 기록 없음) | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L16 | frontend/trading-web/src/features/positions/positions-table.tsx:1 | 포지션 표에 종목명·열 정렬·검색 필터·새로고침 없음(종목명 출처 `/api/symbols/kr` 는 계획에 있음) | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L17 | frontend/trading-web/src/pages/account/account-page.tsx:1 | 포지션 상세(D)·행 끝 «주문» 이동 없음. §8 «v3 §5 에 없음»은 오독(v3 §5 는 v2 §3 의 변경분만 적음) | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L18 | frontend/trading-web/src/features/account-summary/account-summary-region.tsx:1 | 계좌 카드가 선택 계좌 한 장뿐, 계좌 유형 배지·실전 계좌 «지원 안 함» 배지(AS-06) 없음 | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L19 | frontend/trading-web/src/shared/api/market-price.ts:1 | 현재가 404 만 «없음», 오래된 시세에도 시장가 열림 — 명세는 «시세 지연»도 시장가 비활성(지연 기준 초는 미정) | should-fix | 이 변경 | n | 정합 | label:required-state-not-designed |
| L20 | frontend/trading-web/src/features/open-orders/open-orders-table.tsx:1 | 미체결 표에 열 정렬 없음 | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L21 | frontend/trading-web/src/features/account-summary/asset-overview-region.tsx:36 | 측정 근거 없는 `useMemo` | should-fix | 이 변경 | n | 코드 | FE31 |
| L22 | frontend/trading-web/src/features/open-orders/open-orders-region.tsx:32 | «5초마다 자동 갱신» 문구가 폴링 상수와 따로 박힘 | nit | 이 변경 | n | 코드 | FE7 |
| L23 | frontend/trading-web/src/features/open-orders/use-cancel-order.ts:8 | 연타 막기·무효화 묶음이 `use-order-submit.ts` 와 거의 같음 | nit | 이 변경 | n | 코드 | label:duplicated-logic-diverges |
| L24 | frontend/trading-web/src/shared/lib/money.ts:11 | `+` 부호 규칙 재구현(`formatDecimal` 에 `signed` 있음) | nit | 이 변경 | n | 코드 | label:duplicated-logic-diverges |
| L25 | frontend/trading-web/src/features/order-form/order-draft.ts:26 | 전각 숫자·`.5`·`1,000` 거부는 맞지만 문구가 «0보다 큰 수량»이라 형식 원인을 말 안 함 | nit | 이 변경 | n | QA | label:required-state-not-designed |
| L26 | frontend/trading-web/src/features/order-form/order-draft.ts:79 | `71000` 과 `71000.000` 이 다른 서명 → 새 키 | nit | 이 변경 | n | QA | label:path-normalization-mismatch |
| L27 | frontend/trading-web/src/features/order-form/order-form.test.tsx:243 | 시험 빈틈: EDGE-01 을 500 으로 흉내, 미체결 한쪽 실패 시험 없음, «옛 응답 안 덮음» 3곳이 고정 50ms 대기 | nit | 이 변경 | n | QA | TT1 |
| L28 | frontend/trading-web/src/features/open-orders/use-cancel-order.ts:24 | `isSending` 잠금이 안 풀리는 경로 2개(키 생성 예외, 진행 중 `reset()`) → 이후 전송 조용히 무시 | nit | 이 변경 | n | 멱등성 | label:error-swallowed-silently |
| L29 | frontend/trading-web/src/app/query-client.ts:4 | mutation 자동 재시도 금지가 라이브러리 기본값에만 기댐(`mutations.retry: 0` 명시 없음) | nit | 기존 | n | 멱등성 | label:env-or-local-state-assumed |
| L30 | frontend/trading-web/src/features/order-form/order-form.tsx:79 | 서버 오류가 폼 상단이 아니라 입력 칸 아래에 나옴 | nit | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| L31 | docs/features/running/trading-web-shadcn-rebuild/steps/step-4.md:1 | step-4 §1·계획 §1 68행에 «미실현 손익·누적 수익률»이 아직 만들 대상으로 남음 | nit | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |

## 충돌

- L14 ↔ 코드 리뷰 L13 방향: 코드 리뷰는 «오류 상태인데 옛 건수가 보인다»(옛 값을 숨겨라), 정합 리뷰는 «오류 때 받아 둔 표를 지우지 말고 오류 줄만 위에»(옛 값을 남겨라). 고르는 것은 사람 몫.

## 넘길 사항(이번 갭 아님)

- 백엔드 요구(멱등성 L8 원문): 같은 키로 동시에 온 두 번째 주문 요청이 첫 주문을 돌려주지 않고 500(매도는 400). 잠금 뒤 키 재조회 또는 유일 제약 위반을 잡아 기존 주문 반환(`PositionExitTriggerOrchestrator.kt:155` 방식). 백엔드는 이 기능 범위 밖.
- 백엔드 요구: 취소 불가는 409 + 전용 code, 이미 CANCELLED 면 204.
- 실전 계좌 제외(AS-06)가 풀리면 L1·L6 은 실돈 중복 주문 위험이라 다시 볼 것.
- 코드 리뷰 후속 후보 3건(두 쿼리 동시 실패 재시도 범위, 대사 표 로컬 수량 출처, 취소 대화상자 옛 수량)은 `code-review.md` 끝.

<!-- devkit:standard-list hex:7b22636861696e223a22646f63732f66656174757265732f72756e6e696e672f74726164696e672d7765622d73686164636e2d72656275696c642f7265766965772f70616e656c2e6d64222c22726f756e6473223a7b2231223a7b226361757365223a22505220eab8b0eca48020ebb88ceb9e9cecb998eba5bc20eca095ed9598eca78020ebaabbed95a8287472756e6b20ed8c90eca09520ebb688eab08029222c2268656164223a2235323333316436353138363434386534386137653163633433343939613432663434333566336430227d7d7d -->
