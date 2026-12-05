# 정합성 리뷰 결과 — trading-web-shadcn-rebuild step-6 (0단계 화면)

> 범위: `변경분`. 구현을 명세에 대고 본 읽기 전용 리뷰입니다. 코드 품질·스타일은 보지 않았습니다(code-review 몫).
> 근거: 실제로 연 파일에만 기댑니다. 작성자 시험 증거(Node 26 build 0 · lint 0 · 76개 파일 1130 통과)는 읽기만 했고, 시험은 다시 돌리지 않았습니다.
> 저장: spec-reviewer 가 훅으로 파일 쓰기가 막혀 본문을 돌려줬고, 메인 세션이 그대로 옮겨 저장했습니다.

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| 리뷰 대상 | worktree `.worktrees/trading-web-shadcn-rebuild`, HEAD `347043e` 대비 미커밋 변경(미추적 포함). 제외: `frontend/trading-web/CLAUDE.md`, `tech-plan-approval.md`, `docs/proposals/final-check-notest-frontend-dddb0f/`, `review/` |
| 기준 문서 | steps/step-6.md §1~4·§8(11행 사람 결정 2026-11-16) · screen-spec-v3.md §0·§2·§3·§8·§11 · development-plan.md §4-1 12~16행·§6 6행 · feature-spec.md RULE-07·11·13, EDGE-03·09·10 · v3 §8-1 이 가리키는 v2 사양 §13(`.worktrees/ds-lab/design-lab/_shared/SPEC.md:247-263`) |
| 규칙 묶음 | `rule-pointer --list`: dev-team common·ui-common·time·tests, always:dev-team. broken·appliesTo·repo 행 없음 |
| 리뷰어 | spec-reviewer (구현자와 독립, Opus 5.5) |
| 날짜 | 2026-11-16 |

## 1. 요약

| 항목 | 값 |
|---|---|
| 커버리지 신호 (매치율) | 대조한 명세 항목 46개(v3 §3 8 · v3 §8 18 · step-6 §1·2·8 13 · 계획 §6 6행 1 · RULE·EDGE 6) 중 7개에 간격이 걸림. 참고용이며 합격 게이트가 아닙니다 |
| 정합성 영향 간격 | 5개 (막음 0 · 후속 후보 5) |
| 머지 판정 | panel.md 의 review-verdict 결과를 따름 |
| 한 줄 | 사람 결정 3건(ws/subscriptions 만 · REST 제외와 §11 기록 · 일봉은 `{provider}` 만, 5분 뒤 «결과 확인 필요»)과 RULE-07·11·13, 계획 §6 6행은 지켜졌습니다. 다만 카탈로그가 500건에서 잘린 채 필터·더보기를 돌리고, v3·v2 가 정한 오류 문구·끊김 상태 일부가 빠졌습니다 |

## 2. 발견 (findings)

| ID | file:line | 명세 근거 | 무엇이 틀렸나 | 종류 | 근거 조항 | 등급 | 출처 | 회귀 | confidence |
|---|---|---|---|---|---|---|---|---|---|
| R-01 | frontend/trading-web/src/features/broker-status/broker-status-region.tsx:34-41, frontend/trading-web/src/shared/ui/error-notice.tsx:4,18 | screen-spec-v3.md:80 (§3-7 «B 에러(«연동 상태를 불러오지 못했습니다» + 다시 시도)»), step-6 §4 1행 «문구가 v3 §3 과 일치» [x] | KIS 모의 카드 오류 때 공용 `ErrorNotice` 가 `ApiError.userMessage` 또는 «문제가 생겨 불러오지 못했습니다.» 만 보입니다. v3 가 정한 영역 문구 «연동 상태를 불러오지 못했습니다» 는 `src` 전체에서 0건(grep)입니다. 완료 기준 1행은 [x] 인데 이 문구가 빠졌습니다(D14 사유 문구와 함께 둘 수 있음) | 스펙이 부른 상태 미처리(문구) | label:doc-claim-contradicts-code | should-fix | 이 변경 | 아니오 | 높음 |
| R-02 | frontend/trading-web/src/shared/api/subscription-sources.ts:47,97,104, frontend/trading-web/src/features/subscription-manager/catalog-region.tsx:49-56,100, frontend/trading-web/src/features/subscription-manager/catalog-view.ts:20-25 | screen-spec-v3.md:156 (§8-2 좌 «카탈로그 검색(이름·코드·시장·구독 상태 필터, 20건씩 더보기)») | 카탈로그를 한 번에 500건(`CATALOG_LIMIT`, 서버 상한 `coerceIn(1,500)` — KisSymbolCatalogController.kt:39)만 받고, 시장·구독 상태 필터와 더보기를 그 500건 안에서만 돌립니다. KIS 카탈로그 총수는 `krSymbolRepository.count()`(같은 파일:66, KR 전 종목)라 501번째 이후 종목은 더보기로 닿지 않고, 필터 결과가 잘렸다는 표시도 없습니다(«전체 N건» 은 받은 개수). 예: «구독 상태: 구독 중» 에서 500건 밖의 구독 종목이 조용히 빠집니다. 서버는 `market` 을 limit 전에 거를 수 있지만(같은 파일:50-54, Upbit `marketGroup`·pykrx/yfinance `market` 도 있음) 쓰지 않습니다. step-6 §8 5행에 «사소한 정함» 으로만 적혀 있고, 사람 결정(11행)은 이 점을 다루지 않았습니다 | 처리 안 된 상태(잘린 결과) | label:unbounded-output-truncation | should-fix | 이 변경 | 아니오 | 높음(구조는 코드로 확인, 실제 DB 행 수는 재지 않음) |
| R-03 | frontend/trading-web/src/features/collector-health/kis-source-card.tsx:34-36,48-52,129-140 | v2 SPEC.md:263 (§13-13 «소스가 «끊김»이면 B 카드 상단에 오류 줄»), screen-spec-v3.md:153 (§8-1 «v2 §13 기준», 뺀 것은 Upbit 카드·C~G 뿐) | KIS 소스 카드는 모드가 `DISCONNECTED` 여도 줄 안의 «끊김» 배지만 보이고, 카드 상단 오류 줄은 없습니다. 데이터(구독 상태·ws health 의 status)는 이미 받고 있어 RULE-13(API 없음) 사유도 아닙니다(«재연결 시도» 버튼은 API 가 없어 빼는 게 맞음). 단 모드가 여럿일 때(paper 연결·live 끊김) 무엇을 «소스 끊김» 으로 볼지는 명세에 없어 사람 판단이 필요합니다 | 스펙이 부른 상태 미처리 | label:doc-claim-contradicts-code | should-fix | 이 변경 | 아니오 | 중간 |
| R-04 | frontend/trading-web/src/features/collector-health/collector-health-panel.tsx:19, frontend/trading-web/src/features/collector-health/kis-source-card.tsx:47,76-77, frontend/trading-web/src/shared/api/collector-health.ts:41,57 | v2 SPEC.md:251 (§13-1 «수동 새로고침 버튼(진행 중 표시)»), :253 (§13-3 «구독 종목 수, WebSocket 슬롯 사용/최대(막대 + «37/41»)») | 1. «새로 고침» 은 `aria-busy` 만 주고, 눈에 보이는 진행 표시가 없습니다(`button.tsx` 에 aria-busy 스타일 0건). 2. 슬롯은 «슬롯 N/M» 글자뿐이고 막대가 없습니다(`shared/ui/progress.tsx` 있음). 3. 구독 종목 수를 보이지 않습니다. routing 의 `ws`·`rest`(slotUsed·symbols)는 디코드만 하고 쓰지 않습니다 | 누락 동작(표시) | label:doc-claim-contradicts-code | nit | 이 변경 | 아니오 | 중간 |
| R-05 | docs/features/running/trading-web-shadcn-rebuild/screen-spec-v3.md:192-195, frontend/trading-web/src/features/broker-status/broker-status-region.tsx:19, frontend/trading-web/src/features/subscription-manager/subscription-summary.tsx:22 | screen-spec-v3.md:15 (§0-6 «빠진 영역은 §11 에 «API 대기»로 남긴다»), :73 (§3-2 채널 줄 «마지막 수신 시각»), :155 (§8-2 상단 «연결 상태 요약») | API 가 없어 뺀 두 항목이 §11 에 없습니다. 1. 브로커 B 채널 줄의 «마지막 수신 시각» 을 «마지막 연결»(`lastConnectedAt`)으로 바꿨는데, 라벨은 정직하지만 §11 기록이 없습니다. 2. 구독 관리 상단의 KIS 외 소스 연결 상태 요약(Upbit 등)은 코드 주석에만 «서버가 주지 않음» 으로 있고 §11 «구독 관리» 행에는 REST 관찰 목록만 있습니다. step-7 «API 대기 목록 대조» 의 입력이 빠집니다 | 문서 기록 누락 | label:stale-doc-after-change | nit | 이 변경 | 아니오 | 중간 |

## 3. 범위 밖 (안 본 것)

- 시험 재실행 없음(지시대로). 작성자 증거 step-6 §6 만 읽었습니다.
- 끝까지 열지 않은 파일: `src/shared/ui/dropdown-menu.tsx`(shadcn 생성물, D15 검사는 작성자 기록), `src/test/fixtures/backend-responses.ts`, 시험 파일은 `broker-page.test.tsx:93-140` 과 각 시험 파일의 이름 목록만 봤습니다. `execution-toast.test.ts`·`toast-region.test.tsx`·`subscription-sources.test.ts`·`daily-collect.test.ts`·`collector-health.test.ts`(shared) 본문은 보지 않았습니다.
- 백엔드 계약은 일부만 대조했습니다: KisSubscriptionController 전체, KisSymbolCatalogController:30-69, PykrxCatalogController:45-64,94-104, FredController 매핑·동기화 키, collector 서비스의 구독 상태 문자열, SubscriptionChangeStatus, quant-worker app.py `CollectDailyRequest/Response`. Upbit·yfinance·FRED 항목 DTO 필드 이름과 routing-status·ingest-health DTO 는 작성자 대조(step-6 §5 1행)를 믿고 따로 열지 않았습니다.
- code-review 로 넘김(정합성 아님): 구독 결과 `ToastRegion` 이 체결 알림 `ToastRegion` 과 같은 자리입니다(`toast-region.tsx:27` `fixed right-4 bottom-4 z-[60]`, 쓰는 곳 `execution-stream-provider.tsx:56`·`subscription-manager.tsx:32`). 두 알림이 동시에 뜨면 겹쳐 서로 가릴 수 있습니다(v3 §2-7 체결 토스트 유지와 닿음, 회귀는 증명 안 됨).
- open-questions: 고위험 ASK 열림 0건(open-questions.md:55). 07·09·10·22·24 는 이 step 과 무관하거나 ASSUME 입니다.
