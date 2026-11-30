# Trading 도메인 — 주문·체결·계좌·정산 (paper-trading)
<!-- devkit:pointer
path: ^backend/(trading-api/src/main/.+\.kt|quant-[a-z]+/src/.+\.py)$
why: 계좌·주문·체결·포지션·정산의 금액과 상태 전이를 다루는 코드(trading-api, 퀀트 금액 계산)
-->
<!-- devkit:scope narrows DD13 -->
<!-- devkit:form v2 -->

이 파일은 계좌·주문·체결·포지션·정산 코드의 금융 안전 기준(금액 타입, 상태 전이, 상태 변경의 추적)을 정한다. 금액 오차, 안 되는 상태 전이, 원장에 남지 않는 금액 변경, 두 번 처리되는 주문을 막는다. 서비스 구성과 옛 설계 그림은 설명 문서 [전체 PRD](../../docs/reference/prd/paper-trading.md)·[trading-api PRD](../../docs/reference/prd/trading-api.md)에 있다.

## 조항

<!-- gt:PTG1 -->
- 금액 계산에 부동소수점을 쓰지 않는다. Kotlin·Java 는 `BigDecimal`, Python 은 `Decimal` 로 계산한다. devkit DD13 을 금액 계산까지 좁힌다.
  Why: 부동소수점 이진 오차가 체결·수수료·잔고 계산에 누적돼 원장과 예수금이 어긋난다(사람 결정 2026-11-29). 화면은 `rules/ui-common.md` PTU5, quant 계산 세부(LEAN 경계 예외 포함)는 `rules/domains/quant.md` PTQ2 가 이 조항을 이기고, `BigDecimal` 다루는 법은 `rules/backend-api.md` PTB4 가 정한다. — enforce: review
<!-- gt:PTG2 -->
- 주문·체결·정산(Order·Execution·Settlement)의 상태 전이는 명시적이어야 한다. Kotlin 도메인 모델에서의 형태는 `rules/backend-api.md` PTB2 다.
  Why: 전이 규칙이 흩어지면 체결된 주문 취소, 정산 두 번 같은 안 되는 전이가 막히지 않는다(사람 결정 2026-11-29). — enforce: review
<!-- gt:PTG3 -->
- 금융 상태(예수금·잔고·포지션·주문·정산 등)를 암묵적으로 바꾸지 않는다.
  Why: 조회·변환의 곁가지로 바뀐 금액은 원장에 남지 않아 대사에서 원인을 못 찾는다(사람 결정 2026-11-29). — enforce: review
<!-- gt:PTG4 -->
- 모든 금융 상태 변경은 감사할 수 있고 이벤트로 추적할 수 있어야 한다.
  Why: 손익·예수금을 나중에 재현·대사하려면 변경마다 기록과 이벤트가 남아야 한다(예: 예수금 변경은 `AccountLedger` 항목, 사람 결정 2026-11-29). — enforce: review
<!-- gt:PTG5 -->
- 주문 처리 흐름(주문 접수, 체결·매칭, 그 결과의 계좌·포지션·원장 반영)은 멱등이어야 한다. HTTP 주문 접수는 devkit FH1, 스케줄러 잡은 FH4, 외부 주문 호출은 DA9 를 따른다.
  Why: 시세 tick 마다 `QuoteEventListener` 가 `LocalMatchingEngine.tryMatchPendingOrders` 로 같은 PENDING·PARTIAL 주문을 다시 매칭하고 GTD 만료 취소 스케줄러(`LocalMatchingScheduler`)도 같은 주문을 건드려, 멱등이 아니면 같은 주문이 두 번 체결·반영된다. devkit FH1 은 체결·매칭 파일(`ExecutionProcessor.kt`·`LocalMatchingEngine.kt`)에 배달되지 않아 이 조항으로 둔다(2026-11-30 합동 리뷰 R1·S1, 사람 결정 2026-11-30). — enforce: review
