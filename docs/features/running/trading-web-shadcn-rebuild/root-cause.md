# Root-cause chain — step-4 리뷰 지적 L1·L2(막음)·R2-01(막음)과 같은 회차 should-fix

status: resolved

> 대상: step-4 원장 화면 첫 구현(미커밋)을 리뷰 패널(review/panel.md)과 재리뷰 2회(review/panel-rereview-1.md·panel-rereview-2.md)가 잡은 막음 3건(L1·L2·R2-01)과, 사람 결정으로 같은 회차에 넣은 should-fix(L5·L6 일부·L9·L12·L13↔L14·L15~L18·R2-02)와 커밋 직전 AE21 검사 지적. 배포된 결함이 아니라 커밋 전 리뷰에서 잡혀 같은 커밋에서 고친 것. step-3 판 사슬은 git `fc584f2` 에 있음.

## 1. Chain

| Layer | Content |
|---|---|
| Symptom | 응답 유실·502/504·제출 중 Esc 뒤 계좌 왕복에서 주문 내용을 고쳐 내면 주문 2건(QA 재현 2/2). 첫 고침 뒤에도 «접수 확인 중» 재전송이 400 을 받으면 «실패»로 보여 새 키 주문이 가능(R2-01). 종목 자유 입력으로 없는 종목·틀린 시장 조합이 주문 POST 까지 감(L2) |
| Direct cause | frontend/trading-web/src/features/order-form/use-order-submit.ts:32 실패 뒤 내용이 바뀌면 새 멱등키를 만들었고, 접수 여부를 모르는 실패(연결·5xx·시간 초과·2xx 해독 실패)와 명확한 거절(4xx)을 가르지 않음. 시도 상태가 화면(React) 안에 있어 계좌 왕복·Esc 에 사라짐 |
| Enabling structure | feature-spec EDGE-01·development-plan §6 이 «실패 재시도는 같은 키»만 정하고 «접수 여부 모름» 상태와 그 출구를 정하지 않음. 종목 선택은 계획이 «목록 API 없음»으로 잘못 적어 자유 입력이 들어옴(step-4 §8 첫 판). 둘 다 리뷰 전까지 아무 검사도 받지 않음 |

## 2. Fix

| Item | Value |
|---|---|
| Site | frontend/trading-web/src/features/order-form/order-attempt-store.ts#OrderAttemptStore |
| Fixed layer | Enabling structure |
| Clause | label:required-state-not-designed |
| Changed files | frontend/trading-web/src/features/account-summary/account-cards-region.tsx · frontend/trading-web/src/features/account-summary/account-summary-region.tsx · frontend/trading-web/src/features/account-summary/asset-overview-region.tsx · frontend/trading-web/src/features/account-summary/mode-description.ts · frontend/trading-web/src/features/account-summary/use-account-detail.ts · frontend/trading-web/src/features/execution-stream/execution-stream-provider.tsx · frontend/trading-web/src/features/open-orders/cancel-order-dialog.tsx · frontend/trading-web/src/features/open-orders/fill-progress.tsx · frontend/trading-web/src/features/open-orders/open-orders-region.tsx · frontend/trading-web/src/features/open-orders/open-orders-table.tsx · frontend/trading-web/src/features/open-orders/use-cancel-order.ts · frontend/trading-web/src/features/open-orders/use-open-orders.ts · frontend/trading-web/src/features/order-form/needs-check-notice.tsx · frontend/trading-web/src/features/order-form/order-attempt-store.ts · frontend/trading-web/src/features/order-form/order-confirm-dialog.tsx · frontend/trading-web/src/features/order-form/order-draft.ts · frontend/trading-web/src/features/order-form/order-fields.tsx · frontend/trading-web/src/features/order-form/order-form.tsx · frontend/trading-web/src/features/order-form/order-limits.tsx · frontend/trading-web/src/features/order-form/use-order-form.ts · frontend/trading-web/src/features/order-form/use-order-submit.ts · frontend/trading-web/src/features/positions/position-detail.tsx · frontend/trading-web/src/features/positions/positions-region.tsx · frontend/trading-web/src/features/positions/positions-table.tsx · frontend/trading-web/src/features/positions/positions-toolbar.tsx · frontend/trading-web/src/features/positions/positions-view.ts · frontend/trading-web/src/features/positions/use-position-names.ts · frontend/trading-web/src/features/positions/use-positions.ts · frontend/trading-web/src/features/reconciliation/reconciliation-region.tsx · frontend/trading-web/src/features/reconciliation/reconciliation-result.tsx · frontend/trading-web/src/features/reconciliation/reconciliation-rows.ts · frontend/trading-web/src/features/reconciliation/use-reconciliation.ts · frontend/trading-web/src/features/selected-account/selected-account-gate.tsx · frontend/trading-web/src/features/stock-header/preselected-symbol.ts · frontend/trading-web/src/features/stock-header/stock-header-region.tsx · frontend/trading-web/src/features/stock-header/symbol-list.tsx · frontend/trading-web/src/features/stock-header/symbol-picker.tsx · frontend/trading-web/src/features/stock-header/use-current-price.ts · frontend/trading-web/src/features/stock-header/use-symbol-list.ts · frontend/trading-web/src/pages/account/account-page.tsx · frontend/trading-web/src/pages/order/order-page.tsx · frontend/trading-web/src/shared/api/account-cards.ts · frontend/trading-web/src/shared/api/account-detail.ts · frontend/trading-web/src/shared/api/accounts.ts · frontend/trading-web/src/shared/api/daily-balances.ts · frontend/trading-web/src/shared/api/decode.ts · frontend/trading-web/src/shared/api/error.ts · frontend/trading-web/src/shared/api/http.ts · frontend/trading-web/src/shared/api/kis-balance.ts · frontend/trading-web/src/shared/api/market-price.ts · frontend/trading-web/src/shared/api/market-type.ts · frontend/trading-web/src/shared/api/orders.ts · frontend/trading-web/src/shared/api/positions.ts · frontend/trading-web/src/shared/api/query-keys.ts · frontend/trading-web/src/shared/api/symbols.ts · frontend/trading-web/src/shared/lib/datetime.ts · frontend/trading-web/src/shared/lib/money.ts · frontend/trading-web/src/shared/lib/order-labels.ts · frontend/trading-web/src/shared/ui/alert-dialog.tsx · frontend/trading-web/src/shared/ui/data-region.tsx · frontend/trading-web/src/shared/ui/input.tsx · frontend/trading-web/src/shared/ui/kpi-item.tsx · frontend/trading-web/src/shared/ui/label.tsx · frontend/trading-web/src/shared/ui/progress.tsx · frontend/trading-web/src/shared/ui/table-layout.ts · frontend/trading-web/src/shared/ui/table.tsx · frontend/trading-web/src/shared/ui/tone-text.tsx |
| 수정 파일 설명 | 결함 수정 자리: L1·R2-01 은 order-attempt-store.ts(신규, 시도 상태를 QueryClient 에 둠·모름/거절 분류·확인 필요 출구)·use-order-submit.ts·use-order-form.ts·order-form.tsx·order-confirm-dialog.tsx·needs-check-notice.tsx·http.ts(제한 시간)·error.ts·orders.ts(분류), L2 는 symbol-picker.tsx·symbol-list.tsx·use-symbol-list.ts·symbols.ts·preselected-symbol.ts, L9 는 order-draft.ts, L13↔L14 는 data-region.tsx·open-orders-region.tsx, AE21 은 order-attempt-store.ts. 나머지는 같은 커밋에 든 step-4 신규 원장 화면(결함 아님)과 사람 결정으로 넣은 빠진 영역 L15~L18 |
| Recurrence | 주문 시도 상태 전환을 order-attempt-store 한 곳에 모아 시험(order-attempt-store.test 34건)이 전환표를 고정 |
| Why the upper layer stays | 명세 쪽 빈칸(EDGE-01 의 «모름» 상태)은 사람 결정(2026-11-15, steps/step-4.md §8)으로 feature-spec EDGE-01·screen-spec-v3 §6 8행에 반영함. 백엔드 멱등 구멍 2건(동시 같은 키 500, 같은 키·다른 본문 미거절)은 사람 결정으로 나중 백엔드 단계(open-questions FLAG-25) |

## 3. Siblings (other sites sharing the same cause)

| Item | Value |
|---|---|
| Search | review/panel.md L1~L31 과 재리뷰 2회의 «같은 종류» 지시(label:required-state-not-designed, FH2) 대조, 주문 시도 상태 전환표 전수(panel-rereview-2.md R2-01 근거) |

| Site (file:line) | Fixed / Left | Reason |
|---|---|---|
| frontend/trading-web/src/features/order-form/order-attempt-store.ts:151 | Fixed | R2-01 — 모름을 거친 시도의 4xx 는 거절로 확정 안 함 |
| frontend/trading-web/src/shared/api/http.ts:43 | Fixed | L6 일부 — 주문 POST 제한 시간 |
| frontend/trading-web/src/features/order-form/order-attempt-store.ts:128 | Fixed | AE21 — 확정 처리 코드 결함을 접수 실패로 보고 재전송하던 것 |
| frontend/trading-web/src/features/open-orders/use-cancel-order.ts:13 | Left | L7 — 취소 DELETE 도 모름을 실패로 보임, 사람 결정 범위 밖이라 findings 후속 |
| frontend/trading-web/src/features/order-form/order-attempt-store.ts:43 | Left | L6 나머지 — 새로고침 뒤 메모리 키 소실, 사람 결정 없음, findings 후속 |
