# Root-cause chain — step-3 리뷰 지적 T1~T9(오류 원문 가림 누락 외) 와 P5

status: resolved

> 대상: step-3 공통 셸 첫 구현(미커밋)을 리뷰 패널(review/panel.md)이 잡은 should-fix 9건과, step-1·2 패널의 P5(오류 원문 가림 없음). 배포된 결함이 아니라 커밋 전 리뷰에서 잡혀 같은 커밋에서 고친 것.

## 1. Chain

| Layer | Content |
|---|---|
| Symptom | 서버 오류 원문에 실린 `accessToken`·`clientSecret` 값과 계좌 본번 8자리(`CANO=12345678`)가 «서버 원문 보기»에 가림 없이 보임(QA 우회 입력 16개 중 12개 누출). 같은 리뷰에서 수집 점 오판정·데이터 기준 시각 오표시·저장소 차단 시 빈 화면 등 8건 |
| Direct cause | frontend/trading-web/src/shared/lib/redact.ts:10 키=값 정규식이 `\b`·밑줄 표기만 보고, :11 계좌 패턴이 `NNNNNNNN-NN`·10자리 이상만 봄 |
| Enabling structure | development-plan·step-3 계획이 판정 기준(가림 대상 패턴, 상태 점 판정 규칙, 데이터 기준 시각의 범위, 저장소 예외 처리)을 정하지 않고 구현자 가정(step-3 §8)에 맡김. 가정은 리뷰 전까지 아무 검사도 받지 않음 |

## 2. Fix

| Item | Value |
|---|---|
| Site | frontend/trading-web/src/shared/lib/redact.ts#redactSensitiveText |
| Fixed layer | Direct cause |
| Clause | label:regex-gate-false-negative |
| Changed files | frontend/trading-web/src/app/App.tsx · frontend/trading-web/src/app/providers/app-providers.tsx · frontend/trading-web/src/app/providers/theme-provider.tsx · frontend/trading-web/src/app/query-client.ts · frontend/trading-web/src/app/routes.tsx · frontend/trading-web/src/app/screens.ts · frontend/trading-web/src/app/shell/account-select.tsx · frontend/trading-web/src/app/shell/app-shell.tsx · frontend/trading-web/src/app/shell/brand.tsx · frontend/trading-web/src/app/shell/data-basis.tsx · frontend/trading-web/src/app/shell/nav-drawer.tsx · frontend/trading-web/src/app/shell/nav-list.tsx · frontend/trading-web/src/app/shell/side-nav.tsx · frontend/trading-web/src/app/shell/theme-select.tsx · frontend/trading-web/src/app/shell/top-bar.tsx · frontend/trading-web/src/app/shell/use-latest-data-time.ts · frontend/trading-web/src/app/styles/index.css · frontend/trading-web/src/features/connection-status/use-connection-status.ts · frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts · frontend/trading-web/src/features/execution-stream/execution-stream-provider.tsx · frontend/trading-web/src/features/execution-stream/execution-toast.ts · frontend/trading-web/src/features/execution-stream/toast-region.tsx · frontend/trading-web/src/features/execution-stream/use-toast-list.ts · frontend/trading-web/src/features/selected-account/selected-account-provider.tsx · frontend/trading-web/src/features/selected-account/selected-account-storage.ts · frontend/trading-web/src/features/selected-account/trading-mode-label.ts · frontend/trading-web/src/features/selected-account/use-account-query.ts · frontend/trading-web/src/pages/account/account-page.tsx · frontend/trading-web/src/pages/broker/broker-page.tsx · frontend/trading-web/src/pages/collector/collector-page.tsx · frontend/trading-web/src/pages/history/history-page.tsx · frontend/trading-web/src/pages/home/home-page.tsx · frontend/trading-web/src/pages/not-found/not-found-page.tsx · frontend/trading-web/src/pages/order/order-page.tsx · frontend/trading-web/src/pages/performance/performance-page.tsx · frontend/trading-web/src/pages/skeleton/skeleton-page.tsx · frontend/trading-web/src/shared/api/accounts.ts · frontend/trading-web/src/shared/api/connection-status.ts · frontend/trading-web/src/shared/api/error.ts · frontend/trading-web/src/shared/api/execution-event.ts · frontend/trading-web/src/shared/api/query-keys.ts · frontend/trading-web/src/shared/lib/redact.ts · frontend/trading-web/src/shared/lib/safe-storage.ts · frontend/trading-web/src/shared/ui/badge.tsx · frontend/trading-web/src/shared/ui/data-region.tsx · frontend/trading-web/src/shared/ui/error-notice.tsx · frontend/trading-web/src/shared/ui/native-select.tsx · frontend/trading-web/src/shared/ui/sheet.tsx · frontend/trading-web/src/shared/ui/skeleton.tsx · frontend/trading-web/src/shared/ui/status-dot.tsx |
| 수정 파일 설명 | 결함 수정 자리는 redact.ts·error.ts·use-latest-data-time.ts·account-select.tsx·connect-execution-stream.ts·use-connection-status.ts·theme-provider.tsx·safe-storage.ts 8개. 나머지는 같은 커밋에 든 step-3 신규 셸 구성(결함 아님)이고 skeleton-page.tsx 는 셸로 대체되어 삭제 |
| Recurrence |  |
| Why the upper layer stays | 계획 문서에 판정 기준을 넣는 것은 설계 변경이라 사람 승인 대상. 이번 기준은 사용자 결정(2026-11-15)으로 review/panel.md «사람 결정»과 steps/step-3.md §8 에 기록했고, development-plan 반영은 후속 |

## 3. Siblings (other sites sharing the same cause)

| Item | Value |
|---|---|
| Search | steps/step-3.md §8 가정 표 전수(14행)와 review/panel.md T1~T9 대조 |

| Site (file:line) | Fixed / Left | Reason |
|---|---|---|
| frontend/trading-web/src/app/shell/use-latest-data-time.ts:9 | Fixed | T3 — 화면 데이터 쿼리만 셈(사용자 결정) |
| frontend/trading-web/src/features/connection-status/use-connection-status.ts:43 | Fixed | T6 — connectionStatus 로 판정(사용자 결정) |
| frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts:18 | Fixed | T5·T7 — 직접 재연결, «재연결 시도 중» 표시 |
| frontend/trading-web/src/app/shell/account-select.tsx:26 | Fixed | T4 — 갱신 실패에도 선택 상자 유지 |
| frontend/trading-web/src/app/providers/theme-provider.tsx:87 | Fixed | T8 — safe-storage 로 저장소 예외를 낮춤 |
