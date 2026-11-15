# Step 4 — 원장 화면

> 구현 step 하나. state.md 로드맵의 4행에 대응합니다. 계획 블록(1~4)은 착수 전, 기록 블록(5~8)은 진행 중 순서대로 채웁니다.
> 막힘·변경은 §8 에 적고, 새 step 이 필요하면 state.md 변경 이력에 올립니다.

---

## 0. Metadata

| Field | Value |
|---|---|
| Step | 4 |
| Title | 원장 화면 (계좌·포지션, 주문) |
| Feature | trading-web-shadcn-rebuild |
| Based on | development-plan §4-1(1·6·7~11·13·19행), §5-4, §6 2·4·5·7·9·EDGE-01~04·06·08·09행, §7, §8-1 RISK-01·02·06·07·08, §8-2 DEC-04·06, §8-3 AS-01~06; screen-spec-v3 §0·§5·§6·§11; v2 사양(`.worktrees/ds-lab/design-lab/_shared/SPEC.md`) §3·§5; feature-spec EDGE-01~09·RULE-03·04·07·11·12·13; review/panel.md «넘길 사항» 1행 |
| Status | 리뷰 수정 회차 2 구현 끝 — 회차 1(L1·L2·L9·L13↔L14·L15~L18), 재리뷰 1회차(`review/panel-rereview-1.md`, 불가: 막음 R2-01) 뒤 회차 2(R2-01 «접수 여부 확인 필요», R2-02 EDGE-01 문서, 부하 시간 초과 시험 15초). 메인 직접 재검증 중 → 정합 재리뷰 2회차 → 커밋 대기 |
| Owner | Maker |

---

**━━ Plan block (착수 전) ━━**

## 1. Goal and scope  (plan)

- Builds: `/accounts`(계좌·포지션)와 `/orders`(주문) 두 화면의 본문. step-3 자리 컴포넌트를 실제 영역으로 바꾼다.
- 계좌·포지션(v3 §5): A 계좌 카드(모드 배지 `LOCAL`/`KIS 모의`, 계좌번호 가림 AS-01) · B 요약 KPI(예수금·홀드 금액·«가용 예수금 = 예수금 − 홀드 금액» 보조 문구, 총자산·평가금액·미실현 손익·누적 수익률은 일별 잔고 마지막 행 + «YYYY-MM-DD 기준», 없으면 빈 상태 — DEC-06) · C 포지션 표(잠금 수량 열, 수량 칸 «매도 가능 N» 보조 줄, 현재가 없음 처리 EDGE-06) · E 원장 대사 축소판(KIS 모의 계좌만, DEC-04).
- 주문(v3 §6): A 종목 헤더(현재가·기준 시각만) · D 주문 폼(«주문 출처: 수동» 배지, 확인 단계, 멱등키 RULE-04·EDGE-01, 비활성 계좌 EDGE-04, 현재가 없으면 시장가 비활성 EDGE-06, 확인 요약 «잠길 수량»(매도), «체결 금액은 체결 후 확정됩니다») · E 미체결 표(취소만·확인 단계 RULE-07, PARTIAL 진행 막대 + «남은 수량 N», 5초 폴링 + 체결 SSE 무효화).
- 넘길 사항 반영: 계좌가 없을 때 `useAccountQuery` 가 영구 `pending` 이 되지 않게 한다(계좌 없음 = 빈 상태 «계좌 없음», 스켈레톤 무한 회전 금지).
- Scope (where this step stops): v3 §11 «계좌·포지션»·«주문» 행의 영역은 만들지 않는다(초기 자본·실현 손익, 비중·당일손익·합계 행, 상세 D 의 매입금액·실현 손익·52주, 대사 차이·처리 상태·«확인함»·예수금/미체결 대사·기록, 호가·체결 틱, 예상 금액·수수료·거래세·홀드될 금액·±1틱·호가단위 검증·빠른 비율, 메모 입력, 정정, 리스크 경고). 3단계 문구(전략 줄·전략 자동 주문 안내)도 없음.
- 범위 밖: 백엔드 수정(FLAG-01), 거래 내역·포트폴리오·홈(step 5), 브로커·수집 화면(step 6).

---

## 2. Approach (how, in what order)  (plan)

1. 백엔드 응답 대조 먼저(RISK-02): 쓰는 API 의 DTO 소스를 읽어 디코더 fixture 를 만든다 — `GET /api/v1/accounts`(`lockedDeposit` 등, AccountResponse.kt), 포지션(PositionResponse.kt — `currentPrice`·잠금 수량 필드·`PriceSource`), `GET /api/accounts/{id}/daily-balances?fromDate&toDate`(PortfolioSnapshotDto.kt, 접두사 `/api` 주의), `GET /api/kis/account/balance?accountId&mode`(KisAccountBalanceResult·KisReconciliationResult), 주문 생성·목록·취소·주문별 체결(OrderController.kt·OrderRequest.kt·OrderResponse.kt), 현재가 `GET /api/market/features/{symbol}`(MarketFeatureResponse.kt). 계획 §4-1 과 어긋나면 멈추고 보고(§9 handoff).
2. 시험 먼저: §4 기준마다 Red 를 확인한 뒤 구현. 금액·수량은 step-2 경계 계층(무손실 파싱·10진 문자열·BigInt 수량 2함수·마스킹·멱등키) 재사용, 새 산술 금지(FLAG-04). «가용 예수금» 은 보조 문구(식 설명)이며 화면에서 빼기 계산을 하지 않는다 — 서버가 가용 금액을 주면 그 값을, 안 주면 식 문구만.
3. 계층(D7): 화면 `src/pages/{account,orders}` → 영역 `src/features/{account-summary,positions,reconciliation,order-form,open-orders}` → `src/shared/api`(새 엔드포인트 디코더·`query-keys`). 모든 Query 키에 accountId(EDGE-03).
4. 4상태: 영역마다 step-3 `DataRegion` 사용(로딩·빈·에러 «다시 시도»·정상, 오류 원문 접힘 + P5 가림).
5. 원장 대사 E(DEC-04·RULE-12): «지금 대사» 를 누를 때만 KIS 잔고 조회(자동 폴링 없음, RISK-08), 실행 중 비활성. 불일치 3구분 표(로컬에만/브로커에만/수량 다름), 로컬 수량·브로커 수량은 두 응답 원문 그대로(차이 계산 없음). 고정 안내 문구. 조회 중 체결 SSE 수신 → «대사 중 체결 발생, 다시 대사 필요»(EDGE-08). GET 외 요청 0. LOCAL 계좌면 E 숨김.
6. 주문 폼: 폼 열림·초기화·성공 때만 새 멱등키, 실패 재시도는 같은 키(EDGE-01). 확인 단계 없이는 POST 0, 제출 중 버튼 비활성(연타 → POST 1). 성공 → 미체결·포지션 무효화. 정정·메모 칸 노출 금지.
7. 미체결 표: 5초 폴링(FLAG-07), 체결 SSE 는 step-3 무효화 그대로. 취소는 확인 대화상자 → DELETE, 실행 중 비활성. 좁은 폭은 가로 스크롤 + 첫 열 고정(EDGE-09).
8. shadcn 프리미티브가 더 필요하면 `npx shadcn@4.23.0 add <이름>`(D15 생성물 검사 통과 확인), 의존성 추가는 `--save-exact` + Node 20 엔진 확인(D12).

---

## 3. Dependencies  (plan)

- Previous step: step-3 (공통 셸, 커밋 `fc584f2`·`046b780`·`498543c`)
- Prerequisites: 백엔드 DTO 대조가 계획 §4-1 과 맞을 것(아니면 멈추고 보고)

---

## 4. Completion criteria  (plan)

- [x] 두 화면의 영역·열 머리·문구가 v3 §5·§6 과 일치, v3 §11 의 뺀 영역은 렌더 안 됨(렌더 시험) — 단 §8 «v3 와 다르게 정한 것» 참조
- [x] 모든 데이터 영역 4상태(로딩·빈·에러 재요청·정상), 계좌 없음에서 스켈레톤이 끝나고 빈 상태(넘길 사항 1행)
- [x] 금액·수량: 디코더 golden(숫자 토큰·문자열 모두 원문 보존), 소스 검사(float 변환 0건, 허용 목록 그대로) 통과
- [x] KPI 기준일: 일별 잔고 있음 → «YYYY-MM-DD 기준», 없음 → 빈 상태(DEC-06)
- [x] 주문 멱등·확인: 확인 없이 POST 0, 연타 POST 1, 실패 재시도 같은 키, 초기화·성공 뒤 새 키, 비활성 계좌 폼 비활성, 현재가 없음 시장가 비활성(§6 5행·EDGE-01·04·06)
- [x] 취소: 확인 단계 거쳐 DELETE 1건, 실행 중 비활성(RULE-07)
- [x] 원장 대사: GET 외 요청 0, 고치기·«확인함» 버튼 없음, 3구분이 응답과 일치, 수량 원문 그대로, 안내 문구 고정, 조회 중 체결 → «다시 대사 필요», LOCAL 숨김(§6 7행·EDGE-08)
- [x] EDGE-03(계좌 전환 중 옛 응답이 새 화면을 덮지 않음), EDGE-09(좁은 폭 표 열 개수 동일), axe-core 위반 0(색 대비 제외)
- [x] `npm run build`·`npm run lint`·`npm test -- --run` 모두 0 종료(Node 20.19.0 포함)

---

**━━ Record block (진행 중 순서대로) ━━**

## 5. Work log  (record)

1. 근거 읽기: 계획 §4-1·§6·§7·§8·§9, v3 §0·§5·§6·§11, v2 사양 §3·§5(정보 구조·문구만, ds-lab 화면 코드는 안 열음), step-3 §5·§8, 새 앱 지침·UI 가이드, 팀 규칙(ui-common·tests). 백엔드 DTO 를 먼저 읽음: `AccountResponse.kt`·`PositionResponse.kt`·`PortfolioSnapshotDto.kt`·`DailyBalanceCommandService.kt`·`KisAccountBalanceResult.kt`·`KisReconciliationResult.kt`·`KisBalancePositionResult.kt`·`OrderController.kt`·`PlaceOrderRequest`·`OrderResponse.kt`·`OrderCommandService.kt`·enum 5종·collector `MarketFeatureController/QueryService/Response`. 계획 §4-1 의 경로·필드와 어긋난 것은 없음(§8 «DTO 대조»에 의미·보강 사항만 기록).
2. 의존성 추가 없음. shadcn 프리미티브만 `npx shadcn@4.23.0 add table alert-dialog input label progress`(package.json 변경 0, D15 검사 통과).
3. 시험 먼저, 층 순서(묶음마다 구현 없이 돌려 Red 확인 뒤 구현):
   - 경계 층(`src/shared`): 날짜(`datetime`) · 디코더 6종(`account-detail`·`positions`·`daily-balances`·`kis-balance`·`orders`·`market-price`) + `decodeEmptyBody`(204) · 금액 표시(`money`). 모두 숫자 토큰·문자열 fixture(`1E-8`·20자리 정수 포함).
   - 체결 SSE 공급자: 받은 체결 수(`useExecutionCount`, 대사 중 체결 감지용) + 체결 무효화 키에 `account-detail` 추가(체결이 예수금·홀드를 바꿈).
   - `SelectedAccountGate`(step-3 넘길 사항): 계좌 목록 로딩·실패·«계좌 없음» 을 본문 앞에서 끝냄, 계좌가 바뀌면 본문 상태를 새로 시작.
   - `DataRegion` 에 `actions`(제목 옆 작업)·`note`(제목 아래 고정 문구) 추가(원장 대사 버튼·고정 안내가 4상태 어느 쪽이든 남도록).
   - 계좌·포지션 화면: 계좌 요약 · 자산 현황 · 포지션 · 원장 대사(KIS 모의만). 원장 대사는 `reconciliation-rows`(순수 함수) → 표 → 영역 순.
   - 주문 화면: 종목 조회 · 종목 헤더 · 주문 폼(`order-draft` 순수 함수 → 훅 → 입력 칸 → 확인 대화상자) · 미체결 표 · 취소 확인.
4. 계층(D7): `src/pages/{account,order}` → `src/features/{account-summary,positions,reconciliation,stock-header,order-form,open-orders}` + `selected-account` 에 게이트 → `src/shared/api`(디코더·`query-keys`)·`src/shared/lib`(`datetime`·`money`·`order-labels`)·`src/shared/ui`(`kpi-item`·`tone-text`·`table-layout`).
5. 시험 도구(`src/test`): `stub-fetch` 핸들러가 요청 옵션(method·body)도 받게 확장, `interact.changeText`, `order-screen`(주문 화면 시험 공용 가짜 백엔드·조작), fixture 빌더(`position`·`orderItem`·`dailyBalance`·`kisBalanceBody`·`marketFeatureBody`).
6. 재사용: 무손실 파싱·`decodeObject` 계열·`normalizeDecimal`·`formatWon`/`formatDecimal`·`formatRateFraction`·`maskAccountNumber`·`remainingQuantity`/`fillProgressPercent`(D6 두 함수)·`createIdempotencyKey`·`DataRegion`·`ErrorNotice`·`useAccountQuery`·`TRADING_MODE_LABEL` 을 새로 만들지 않고 그대로 씀. 새 산술 없음(소스 검사 통과).
7. 함수 40줄: 새 소스 45개 파일의 함수·컴포넌트 길이를 AST 로 재서 초과분(`OrderFields`·`OrderForm`·`useOrderForm`·`ReconciliationRegion`·`SymbolPicker`)을 나눔. 최종 초과 0.
8. 변이 확인 5건(각각 원복): 멱등키를 항상 새로 만들기 → «실패 재시도 같은 키» 실패 / 내용이 바뀌어도 키 재사용 → «내용 바꾸면 새 키» 실패 / 5초 폴링 제거 → 폴링 시험 실패 / 대사 중 체결 감지 제거 → EDGE-08 시험 2건 실패 / 검증 건너뛰기 → 통과(`buildOrderContent` 가 던져 막히는 이중 안전장치라 시험 구멍이 아님).
9. 리뷰 패널 1회차 수정(2026-11-15, 사람 결정 반영, Maker 회차): 시험을 먼저 쓰고 Red 를 돌린 뒤 구현.
   - L1(+L5·L6 일부·L8 일부): `shared/api/http.ts` 제한 시간(`timeoutMs`, 중단 신호를 무시하는 fetch 여도 끝남), `orders.ts` `isDefiniteRejection`·`ORDER_REQUEST_TIMEOUT_MS`, 새 `order-attempt-store.ts`(QueryClient·계좌별 시도 저장소 — sending/unconfirmed/rejected/confirmed, 접수 여부 모름이면 3초 간격 같은 키·같은 본문 재전송, 진행 중 새 제출·초기화 거부, 실패·확정 때 `orders` 무효화), `use-order-submit.ts`·`use-order-form.ts`·`order-form.tsx`(«접수 확인 중» 알림·입력 잠금, 확인 대화상자는 시도 번호로 열림 판단, 진행 중 Esc 무시는 저장소의 지금 값으로).
   - L2(+L12): 새 `shared/api/symbols.ts`(국내 `/api/symbols/kr`, 해외 `/api/yfinance/symbols/search`), `features/stock-header/{use-symbol-list,symbol-list,symbol-picker}`(국내·해외 탭 + 검색 + 행 선택, 직접 입력 없음), `data-region.tsx` 의 `RegionBody` 재사용.
   - L9: `order-draft.ts` 소수 자릿수 상한(수량 8·지정가 4, 끝자리 0 포함 글자 수 비교, 산술 없음).
   - L13↔L14: `DataRegion` `staleSince`(받아 둔 데이터가 있는 갱신 실패는 표 유지 + 오류 줄 + «마지막 갱신 … 기준»), 포지션·미체결·계좌 요약·자산 현황·종목 헤더에 적용.
   - L15: `order-limits.tsx`(가용 예수금, 매도일 때 선택 종목 `orderableQuantity`, 서버 값만). L18: `shared/api/account-cards.ts`·`account-cards-region.tsx`(영역 «계좌 카드»). L16·L17: `positions-view.ts`(정렬·필터 순수 함수)·`use-position-names.ts`·`positions-toolbar.tsx`·`position-detail.tsx`·`preselected-symbol.ts`, 포지션 표 열 정렬·행 선택·«작업» 열(«주문»).
10. 재리뷰 1회차 수정(2026-11-15, 사람 결정 반영, Maker 회차 2): 시험을 먼저 쓰고 Red 를 돌린 뒤 구현.
   - R2-01: `order-attempt-store.ts` 에 phase `needsCheck`·시도별 `wasUnknown`·`unusableStreak`·`ORDER_NEEDS_CHECK_AFTER=3`·`abandon()`·`isCurrent`(응답이 돌아온 시도가 지금 시도인지), `use-order-form.ts` `startNewOrder`, 새 `needs-check-notice.tsx`(«접수 여부 확인 필요» + «새 주문 작성» → 경고 → «그래도 새 주문 작성»/«취소»). 모름이 된 키의 뒤 4xx·2xx 해독 실패는 거절로 확정하지 않고 같은 키 재전송, 연속 3번이면 «확인 필요»(입력 잠금·재전송 유지, 2xx 오면 확정).
   - R2-02: feature-spec EDGE-01·v3 §6 8행을 같은 결정으로 고침.
   - 같은 종류 훑기(주문 시도 상태 전환표 전체): 모름이었던 키가 거절·초기화·새 키가 되는 길 — 재전송 4xx(R2-01) · 새 제출(진행 중 거부) · clear/clearSettled(확인 필요도 진행 중으로 거부) · 확인 필요에서 사람이 버리는 길(abandon, 새로 생긴 전환이라 뒤늦게 돌아온 응답이 시도를 되살리지 못하게 `isCurrent` 로 막음) · 화면 입력·초기화 버튼·Esc(저장소의 진행 여부로 판단) · 계좌 왕복. 더 찾은 뚫린 길 없음(abandon 늦은 응답 1건은 만들면서 막음).
   - 시험 속도: 부하 속 전체 스위트에서 5초를 넘긴 axe 시험 4개·`positions.test` «새로고침» 1건의 제한 시간만 15초로(단언 그대로, `devkit:test-change` 사유 주석).

## 6. Verification  (record)

| What | How it was checked | Result |
|---|---|---|
| Red 확인 | 묶음마다 구현 전 `npx vitest run <묶음>` | 경계 7파일 import 실패 · 공급자 11건 실패 · 게이트 import 실패 · 계좌 화면 20건 실패 · 대사 11건 실패 · 주문 폼 19건·미체결 16건·주문 화면 9건 실패 · `order-draft` import 실패 · `DataRegion` 신규 4건 실패 · `formatWonSigned` 1건 실패. `money` 첫 묶음(`formatAmount`)은 시험과 구현을 연달아 써서 Red 를 따로 돌리지 않음(이후 `formatWonSigned` 로 Red 확인) |
| v3 §5·§6 영역·열 머리·문구, §11 부재 | `account-page.test`(열 머리 10개·«초기 자본» 등 부재), `order-page.test`(영역 순서·호가·전략 줄 부재), `open-orders.test`(열 머리 10개·정정 없음), `order-form.test`(메모·±1틱·빠른 비율·예상 금액 부재) | 통과 |
| 4상태, «계좌 없음» | 영역별 로딩·빈·에러(«다시 시도» 재요청 횟수)·정상: 계좌 요약·자산 현황·포지션·미체결·종목 헤더·원장 대사, `selected-account-gate.test`(계좌 0개·LIVE 만 있음·목록 실패 후 재시도) | 통과, 계좌 없음에서 `role=status` 없음 |
| 금액·수량 golden, 소스 검사 | 디코더 시험 6파일(숫자 토큰·문자열·`1E-8`·20자리), `src/test/guards`(float 변환 0건, 허용 목록 2파일 그대로) | 통과 |
| KPI 기준일(DEC-06) | `account-page.test`: 기준일이 가장 늦은 행(정렬 보장 없음), 없음 → 빈 상태 문구·«기준» 없음 | 통과 |
| 주문 멱등·확인(§6 5행) | `order-form.test` 19건 + `order-draft.test`: 확인 전 POST 0, «돌아가기» 0, 연타 1건, 실패 재시도 같은 키, 내용 변경 후 새 키, 초기화·성공 뒤 새 키, 성공 시 `orders`·`positions`·`account-detail` 무효화, 비활성 계좌(EDGE-04), 현재가 없음 시장가 비활성(EDGE-06), 시장가는 `limitPrice` 없이 | 통과, 변이 3건 실패 확인 |
| 취소(RULE-07) | `open-orders.test`: 확인 전 DELETE 0, «닫기» 0, 확인 시 1건·연타 1건, 실패 시 대화상자 안 오류 | 통과 |
| 원장 대사(§6 7행·EDGE-08) | `reconciliation.test` 13건 + `reconciliation-rows.test` 5건: 자동·새로고침으로 GET 0, 누를 때 GET 1(`accountId=2&mode=PAPER`), 모든 요청 GET, 버튼은 «지금 대사» 만, 3구분(로컬에만=`missingInKis`·브로커에만=`missingInLocal`·수량 다름)·수량 원문(`12.5000`), 고정 안내, 조회 중 체결 → «다시 대사 필요», 다시 대사하면 해제, LOCAL 숨김, 실패 시 «실패» 배지 | 통과, 변이 1건(2시험 실패) 확인 |
| EDGE-03 | 계좌 화면(포지션)·주문 화면(미체결): 옛 계좌 응답 보류 → 계좌 전환 → 옛 응답 도착 | 통과 |
| EDGE-09 | 포지션·미체결·대사 표: `overflow-x-auto` 틀 + 첫 열 `sticky left-0`, 열 개수 10·10·4 고정 | 통과 |
| axe-core 위반 0(색 대비 제외) | 계좌 화면, 대사 결과 표 포함 화면, 주문 화면(확인 대화상자 포함), 미체결 표(진행 막대), 취소 대화상자 | 통과 |
| 갱신 | `open-orders.test`: 5초마다 상태별 2요청(가짜 `setInterval`), 체결 SSE → 즉시 2요청 | 통과, 폴링 제거 변이로 실패 확인 |
| 리뷰 회차 Red→Green | 항목마다 구현 전 실패를 확인: http 제한 시간 1·`isDefiniteRejection` 15·시도 저장소 import 실패·주문 폼 «접수 여부 모를 때» 9·종목 목록 12·자릿수 5·DataRegion stale 4·한도 5·계좌 카드 9·포지션 14 | 구현 뒤 모두 통과(최종 수치는 아래 «리뷰 회차 최종») |
| 재리뷰 회차 Red→Green(R2-01) | 저장소 시험 11건(import·`abandon` 없음·4xx 거절 확정으로 실패) → 구현 뒤 통과. 화면 시험 6건(«접수 여부 확인 필요» 없음으로 실패, 모름→재전송 400 «실패 안 보임» 1건은 저장소 고침 뒤 작성이라 처음부터 통과) → 통과. 시험 행: 모름→재전송 400→실패 안 보임·새 키 0 · 모름→4xx 3회→확인 필요+잠금 · 확인 필요→2xx 확정 · 2xx 해독 실패 3회→확인 필요 · 새 주문 작성은 경고를 거친 뒤에만 새 키 1개 · 경고 «취소» → 새 키 0 · 확인 필요 중 계좌 왕복 유지 · 버린 시도의 늦은 응답(모름·2xx)이 저장소를 되살리지 않음 | 통과(order-form 폴더 3파일 126) |
| 전체 시험 (Node 26) | `npm test -- --run` 3회 | 3회 모두 0 종료, 47개 파일 · 592 통과 (step-3 말 31개 파일 414) |
| build·lint (Node 26) | `npm run build`·`npm run lint` | 모두 0 종료 |
| Node 20.19.0 | `npx -y node@20.19.0 node_modules/vitest/vitest.mjs --run` 2회, `tsc -b`, `eslint .`, `vite build` | vitest 2회 모두 0 종료(47개 파일 · 592 통과), 나머지 0 종료 |
| 함수 길이 | AST 로 새 소스 함수·컴포넌트 줄 수 | 40줄 초과 0 |
| rule-pointer | 새 소스 45개 파일에 `rule-pointer --list` | common·nextjs·ui-common·time·failure-handling·tests. `nextjs.md` 는 Vite 앱이라 해당 없음(알려진 오지정). failure-handling 의 «멱등키 없는 주문 POST» 확인 항목은 해당 없음(키 있음) |

## 7. Result  (record)

- Done: 계좌·포지션(계좌 요약, 자산 현황, 포지션 표, 원장 대사 축소판)과 주문(종목 조회·종목 헤더, 주문 폼과 확인 단계·멱등, 미체결 표와 취소 확인) 두 화면 본문. step-3 넘길 사항(계좌 없음 영구 pending) 해소.
- 주의: 커밋 안 함(메인 세션 검토 후 커밋). 실제 백엔드를 띄워 본 확인은 없음 — 응답 모양은 DTO 소스 대조와 fixture 로만 확인.
- Changed files: 보고(마지막 메시지)에 목록. 기존 파일 수정은 `execution-stream-provider(.test)`·`query-keys`·`accounts`(상수 export)·`decode(.test)`(`decodeEmptyBody`)·`data-region(.test)`(`actions`·`note`)·`main.test`(제한 시간)·`src/test` 도구 3개·두 화면 자리 파일.

## 8. Problems found  (record)

| Problem | How it was handled |
|---|---|
| 일별 잔고 `pnlAmount`·`pnlRate` 의미가 v3 §5-2 라벨과 다름: 서버 계산은 `총자산 − 계좌 예수금`(`DailyBalanceCommandService.kt`, 총자산 = 가용 예수금 + 평가금액)이라 «미실현 손익»·«누적 수익률»이 아님(평가금액 − 홀드 금액에 가까움) | 계획 §4-1 20행은 필드 이름만 정해 계획과 어긋남은 아님. 사람 결정(2026-11-15, 메인 세션 팝업): 두 카드를 빼고 API 대기. v3 §5-2·§11 갱신, `account-page.test` 에 미표시 시험 추가(Red 확인 → Green). 백엔드 요구로 기록 |
| 같은 멱등키면 서버가 본문을 보지 않고 먼저 만든 주문을 돌려줌(`OrderCommandService.kt:51`, 본문이 다르면 4xx 하는 규칙 FH1 과 다름) | 화면에서 막음: 실패한 주문을 같은 내용으로 다시 보낼 때만 같은 키, 내용이 바뀌면 새 키(계획 «폼 열림·초기화·성공 때만 새 키» 에 «내용 변경» 한 경우 추가, 시험 있음). 백엔드 요구로 기록 필요 |
| `PlaceOrderRequest.marketType` 이 필수인데 계획·v3 §6 에 시장 입력이 없음 | «종목 조회» 영역에 종목 코드 + 시장 선택을 둠(기본값 없음, 안 고르면 «종목 코드와 시장을 입력하세요»). 종목·시장 목록 API 가 없어 직접 입력 → 리뷰 S-02: 목록 API 있음(`/api/symbols/kr`, `/api/yfinance/symbols/search`). 사용자 결정(2026-11-15): 국내·해외 탭 + 전체 목록(서버 목록 앞부분, 스크롤) + 검색칸으로 좁히기, 행을 눌러 선택. 직접 입력 없음. 해외는 카탈로그 등록 종목만 |
| 리뷰 패널 1회차(`review/panel.md`, 판정 불가 — 막음 L1·L2, 후속 29건 findings 기록) 사람 결정(2026-11-15) | L1(사용자 «주문이 실패했는데 실제로는 서버에 접수되는 건 절대 안 됨», 앞의 «접수 여부 모름» 안을 대체): 연결 실패·5xx·시간 초과·2xx 해독 실패는 «실패»로 보이지 않고 «접수 확인 중» + 입력 잠금, 같은 키·같은 본문으로 간격을 두고 자동 재전송해 서버 응답(기존 주문 반환 또는 새 접수)으로 확정. 명확한 거절(검증 4xx)만 «실패» + 수정 허용. 서버가 계속 죽어 있으면 «접수 확인 중» 유지 + 미체결 목록 표시(실패 단정 금지). 주문 POST 제한 시간 둠, 실패·확정 때 그 계좌 `orders` 무효화(L5·L6 함께). 동시 같은 키 500(백엔드 L8)은 재전송 간격으로 흡수. L2: 위 종목 목록 결정. 빠진 영역 L15~L18(주문 폼 가용 예수금·매도 가능 수량, 포지션 종목명·정렬·검색, 포지션 상세·«주문» 이동, 계좌 유형 배지·«지원 안 함») 이번 회차에 함께. L13↔L14 충돌: 표는 남기고 위에 오류 줄 + «마지막 갱신 시각 기준» |
| 수량·가격 자릿수 상한 없음(리뷰 QA F3) | 사용자 결정(2026-11-15): 서버 열에 맞춤 — 수량 소수 8자리, 지정가 소수 4자리 초과는 입력 오류. 국내 소수 수량은 그대로 받음 |
| 응답에 종목명이 없음(포지션·주문 모두 `ticker` 만) | 리뷰 회차: 포지션은 `/api/symbols/kr` 로 국내 종목명을 코드별 조회해 «종목명 + 코드 보조 줄», 해외·조회 실패는 코드만. 미체결 표는 코드만 그대로 |
| 주문 목록 API 가 상태 필터 하나만 받음 | 미체결은 `status=PENDING`·`status=PARTIAL` 두 요청을 합침(5초마다 2건, 한쪽 실패면 전체 실패), 정렬은 주문번호 내림차순(서버 정렬 보장 없음) |
| `main.test` 가 시험 47개 병렬 실행에서 기본 5초를 넘겨 2회 연속 실패(단독 1.3초, step-2·3 의 P1 계열 부하 문제) | 이 파일의 제한 시간만 15초로 늘림(단언 그대로, `devkit:test-change` 사유 기록). 이후 Node 26 3회·Node 20 2회 모두 통과 |
| (리뷰 회차) 종목 목록 API 가 있어 직접 입력을 없앰 | 사람 결정대로 국내·해외 탭 + 서버 목록 앞부분(200건) + 검색칸, 행 클릭으로 선택. 시장은 행에서 정해짐. 해외 카탈로그 `market` 은 US·INDEX 뿐이라 NASDAQ·NYSE 를 정할 수 없어 해외 행은 «선택 불가»(추측 금지). 사람 결정(2026-11-15, FLAG-23): 해외도 주문 가능해야 하며, 이번 커밋은 «선택 불가» 그대로, 거래소 정보는 별도 작업에서 채움. 위 «PlaceOrderRequest.marketType» 행의 직접 입력 방식은 대체됨 |
| (리뷰 회차) 접수 여부 모름 처리의 가정값 | 재전송 3초 고정·횟수 상한 없음·제한 시간 10초·408/429 는 «모름»·그 밖 4xx 는 거절(open-questions FLAG-22, 상수 한 곳씩). 취소 DELETE(`use-cancel-order.ts`)에도 «모름을 실패로 보임» 꼴이 있으나 L7 후속으로 보고만 함 |
| (리뷰 회차) 새로고침 뒤 메모리 키 소실(L6 나머지) | 사람 결정에 없어 고치지 않음, 남음. 확정이 화면 밖(언마운트 중)에서 일어나면 성공 문구 없이 기록만 정리됨(미체결 목록으로 확인), 2xx 해독이 계속 실패하면 «접수 확인 중» 이 계속됨 |
| (재리뷰) R2-01: 모름 뒤 재전송이 받은 4xx 를 «실패» 로 확정해 접수된 주문이 실패로 보이고 새 키로 두 번째 주문이 나갈 수 있음(백엔드는 키 조회가 계좌 잠금보다 먼저라 앞 전송이 안 끝났으면 재전송이 4xx 가능, `OrderCommandService.kt:51`·`:55`) | 사람 결정(2026-11-15): 한 번이라도 모른 시도의 뒤 4xx·2xx 해독 실패는 거절로 확정하지 않고 «접수 확인 중» + 같은 키·같은 본문 재전송 계속(앞 전송이 끝나면 서버가 기존 주문을 돌려줘 확정). 이어서 3번이면 «접수 여부 확인 필요»(입력 잠금 유지, 미체결 목록 확인 안내, 재전송 유지, 2xx 오면 확정). «새 주문 작성» 은 경고(«이전 주문이 접수됐을 수 있습니다…») 뒤 사람이 직접 눌러야만 시도를 버리고 폼 초기화(새 키). 화면이 미체결 목록에 같은 주문이 있는지 판정하지는 않음(근거 없음). 처음부터 받은 명확한 4xx 는 그대로 «실패» + 수정 허용. 횟수 3 은 가정(FLAG-22) |
| (재리뷰) 해외 보유 종목의 포지션 «주문» 이동 | 사람 결정(2026-11-15): 허용. 시장(NASDAQ 등)은 서버 포지션이 준 사실이라 추측이 아니며 FLAG-23(해외 카탈로그 행 «선택 불가»)과 어긋나지 않음. 코드 변경 없음 |
| (재리뷰) 부하 속 전체 스위트에서 axe 시험 4개(`open-orders`·`reconciliation`·`account-page`·`order-page`)와 `positions.test` «새로고침» 1건이 5초 초과(단독 실행은 통과) | `main.test` 선례대로 해당 시험의 제한 시간만 15초, 단언 그대로 |
| (재리뷰, 남음) 취소 DELETE(`use-cancel-order.ts`)의 «모름 = 실패» 꼴 | 보고만(L7 후속, 이번 회차 범위 밖) |
| (리뷰 회차) 백엔드 멱등 구멍 2건(동시 같은 키 500, 같은 키·다른 본문 미거절) | 사람 결정(2026-11-15): 나중 백엔드 단계에서 고침, findings 기록 유지(open-questions FLAG-25). 화면은 재전송 간격과 «내용이 바뀌면 새 키» 로 흡수 |
| (리뷰 회차) 계좌 유형 배지·카드 영역 | v2 의 PAPER/VIRTUAL 이 백엔드 `AccountType`(STOCK·CRYPTO)과 달라 실제 값을 «주식»·«암호화폐» 로 표기. 카드는 «계좌 요약» 과 별도 영역 «계좌 카드» 로 신설(FLAG-24). 포지션 상세 D 는 v3 §5-4·§11 제외 뒤 평가금액·미실현 손익 둘뿐. 표 마지막에 «작업» 열(행 끝 «주문») 추가로 열 머리 11개 |

v3 와 다르게 정한 것(사소·되돌리기 쉬움, 바꿀 수 있음):

| 항목 | 정한 방식과 근거 |
|---|---|
| 영역 나눔 | 계좌 카드(A)와 예수금·홀드·가용 KPI(B 앞쪽)를 한 영역 «계좌 요약» 으로 합침(같은 응답이라 4상태·«다시 시도» 가 두 번 뜨지 않게). 일별 잔고 KPI 는 별도 영역 «자산 현황»(요청이 달라 상태가 따로). 주문 화면은 «종목 조회»(입력)와 «종목 헤더»(조회 뒤 현재가·기준 시각) 를 나눔 |
| 가용 예수금 | 서버가 `availableDeposit` 을 주므로 그 값을 보이고 «가용 예수금 = 예수금 − 홀드 금액» 은 보조 문구만(화면 계산 없음) |
| 포지션 단위 | 응답에 통화가 없어 단위 없이 자리 구분만(`formatWon`: 소수부가 모두 0 이면 정수). 계좌 KPI 는 `baseCurrency`(KRW → «원», 그 밖 → 코드 접두) |
| 가격소스 라벨 | 백엔드 `PriceSource` 4값을 «실시간»·«지연»·«수동»·«알 수 없음» 으로(v2 의 KIS_WS/LOCAL 라벨은 백엔드와 다름). `UNKNOWN` 이면 현재가 «-», `REDIS_STALE` 이면 마지막 값 + «갱신 시각 기준» |
| 일별 잔고 조회 구간 | 서버가 구간을 필수로 받아 «오늘(현지 날짜)까지 1년», 서버 정렬 보장이 없어 기준일 최댓값 행을 고름 |
| 현재가 | `GET /api/market/features/{symbol}?windows=1m` 의 첫 구간 종가 = 현재가, `asOf` = 기준 시각. 404(시세 없음)는 오류가 아닌 «현재가 없음», 그 밖의 실패는 오류 |
| 주문 조건 | DAY·GTC·IOC·FOK 만(GTD 는 만료 시각 입력이 필요해 뺌). 기본값: 구분 매수, 유형 지정가, 조건 DAY |
| 수량·가격 입력 | `^\d+(\.\d+)?$` 만 받고(지수·부호·자리 구분 거부) 0 이하는 거부, 정규화해 문자열로 전송. JSON 본문의 문자열 금액을 Jackson 이 받는지는 실서버에서 확인 못 함(기본 설정은 받음) |
| 확인 단계 문구 | 버튼 이름은 동작 기준(`ui-behavior` 13): «주문 접수»/«돌아가기», «주문 취소하기»/«닫기». 실패하면 대화상자는 닫히고 폼에 «다시 시도»(= 확인 단계 다시 열기) |
| 미체결 보조 표기 | 구분 «매수»/«매도»(`tone-buy`/`tone-sell`), 상태 «접수»/«부분 체결», 제목 옆 «미체결 N건», 제목 아래 «5초마다 자동 갱신», 진행 막대 `aria-label` «체결 진행률» |
| 원장 대사 | `missingInKis` = «로컬에만», `missingInLocal` = «브로커에만»(응답 이름이 로컬 기준). 결과는 보는 동안만 보관(`gcTime: 0`, 재시도 없음 — KIS 호출 한도 RISK-08). 체결 감지는 조회를 시작한 뒤 체결 이벤트가 하나라도 오면(결과가 이미 보이는 동안 포함) 표시 |
| 체결 → 예수금 | 체결 수신 시 `account-detail` 도 무효화(체결이 예수금·홀드를 바꿈), 주문 성공·취소 성공 때는 이 계좌의 `orders`·`positions`·`account-detail` |
| 시간 표시 | ISO 시각을 브라우저 현지 «YYYY-MM-DD HH:MM:SS» 로 표시만 함(step-3 데이터 기준 시각과 같은 방식). 팀 규칙 `time.md`(KST naive 저장·응답 규칙)는 bico 백엔드 계열 규칙이고 이 백엔드는 `Z` 인스턴트를 내므로 변환·저장 없이 표시 전용으로만 해석 |
| 범위 밖으로 둔 것 | 호가·체결 틱(리뷰 회차에 포지션 행 «주문» 이동·종목 목록 선택·폴링 실패 시 표 유지는 구현, 위 행 참조) |
