# step-4 명세 정합 리뷰 (spec-review)

## 0. 메타데이터

- 대상: worktree trading-web-shadcn-rebuild 의 frontend/trading-web 미커밋 변경(step-4, 계좌·포지션·주문)
- 기준: step-4.md 1·2·4·8절, screen-spec-v3 0·5·6·11절, development-plan 1절 표(66-83행)·4-1·6·8-2·8-3·9절, feature-spec 5절 상태표·RULE-03·04·07·11·12·13·EDGE-01-09, v2 SPEC 0·3·5절
- 규칙 묶음(rule-pointer --list): ui-common, failure-handling, always:dev-team. broken·repo 행 없음
- 시험: 다시 안 돌림. 작성자 로그 step4-test-evidence.log 10-11줄 «48 passed / 604 passed» 확인
- 판정 원칙: 승인 계획 1절 표의 초록 행(9절 «이것만 만들어라»)을 빼먹었고 8절의 뺀 근거가 사실과 달라 잘못된 주문으로 이어질 수 있는 것, 위험도 높은 명세 규칙을 승인 없이 바꾼 것은 blocker. 정보 표시만 빠지고 기존 동작을 안 바꾸는 누락은 should-fix(만들거나 v3 11절·step-4 8절에 사람 승인으로 기록)

## 1. 요약

- 머지 판정: 불가. blocker 2건(둘 다 출처 이 변경, 회귀 아님)
- blocker: S-01 멱등키 규칙(EDGE-01)을 승인 없이 바꿈. S-02 주문 종목 선택을 자유 입력으로 바꿨고 근거(«목록 API 없음»)가 사실과 다름
- should-fix 8건: 승인 계획 초록 행 누락 4건(주문가능수량·가용 예수금 / 종목명·정렬·필터 / D 상세·«주문» 이동 / 계좌 카드 목록·유형·«지원 안 함»), 시세 지연 처리, 오류 때 표 유지, 미체결 두 요청 합치기 경쟁, 미체결 열 정렬
- nit 3건: 서버 오류 위치, v2 문구 바꿈(8절 기록분), 낡은 문서 2곳

## 2. 발견 (findings)

| ID | file:line | 근거 조항 | 명세 근거 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | confidence |
|---|---|---|---|---|---|---|---|---|
| S-01 | frontend/trading-web/src/features/order-form/use-order-submit.ts:32-35, order-draft.ts:79-89 | label:doc-claim-contradicts-code | feature-spec EDGE-01 «같은 멱등키로 재시도해 중복 주문이 생기지 않는다. 키는 폼 초기화 때만 새로 만든다»(높음), RULE-04, step-4 2절 6, plan 6절 5행 | 실패 뒤 내용(수량·가격 등)이 바뀌면 새 키를 만든다(step-4 8절 2행, 사람 결정 기록 없음). EDGE-01 이 막으려는 «응답 유실» 상황에서 서버엔 첫 주문이 접수됐는데 사용자가 값을 고쳐 다시 내면 새 키로 두 번째 주문이 생긴다. 명세대로면 서버가 첫 주문을 돌려줘 중복은 없다(대신 다른 내용이 접수된 듯 보이는 문제가 있음, OrderCommandService.kt:51). 두 위험을 맞바꾼 설계 변경이라 사람 결정이 필요. 추천 순: 1. 실패 뒤엔 입력을 잠그고 «다시 시도»(같은 키)와 «초기화»(새 키 + 앞 주문이 접수됐을 수 있다는 안내)만 허용 — 명세 그대로, 중복은 사용자가 고를 때만 / 2. 현재 구현 유지 + EDGE-01 문구 개정 승인 / 3. 백엔드가 같은 키·다른 본문을 4xx 로 거절(FLAG-01 재결정) | blocker | 이 변경 | 아니오 | 높음 |
| S-02 | frontend/trading-web/src/features/stock-header/symbol-picker.tsx:32-65, shared/api/market-type.ts:4 | label:doc-claim-contradicts-code | v2 5-1 «검색 가능한 선택 입력(종목명·코드)», plan 1절 74행 «주문 · A 종목 선택 초록 /api/symbols/kr», plan 9절 «1절 표에서 초록인 영역을 만들어라» | 종목 코드 자유 입력 + 시장 5값 선택으로 바꿨다. step-4 8절 3행 근거 «종목·시장 목록 API 가 없어»는 사실과 다르다: collector GET /api/symbols/kr?query·market·limit 가 symbol·name·market 을 준다(backend/collector-api/.../presentation/kis/KrSymbolController.kt:13,17-22, dto/KrSymbolDto.kt:5-8). 결과로 없는 종목이나 틀린 시장 조합이 확인 단계를 지나 POST 까지 간다(주문 대상 오입력). KR 외 시장(NASDAQ 등)은 이 API 로 못 고르니 그 부분은 따로 정해야 함 | blocker | 이 변경 | 아니오 | 높음(API 존재) |
| S-03 | frontend/trading-web/src/features/order-form/order-fields.tsx:124-155, order-form.tsx:69-81 | label:required-state-not-designed | v2 5-8 «주문가능수량·가용 예수금», plan 1절 79행 초록(orderableQuantity·availableDeposit), feature-spec 5절 «API 없는 영역은 빼고 v3 11절에 기록», v3 0-6 | 폼에 가용 예수금(계좌 상세 서버 값)과 매도 주문가능수량(포지션 orderableQuantity)이 없다. v3 11절·step-4 8절 어디에도 뺀 기록이 없다. 매수 주문가능수량은 나눗셈이 필요해 FLAG-04 상 API 대기로 기록하는 게 맞다 | should-fix | 이 변경 | 아니오 | 높음 |
| S-04 | frontend/trading-web/src/features/positions/positions-table.tsx:14-25,52,78-96 | label:required-state-not-designed | v2 3-4 «종목(종목명 + 코드 보조 줄)», 3-6 열 머리 정렬(기본 평가금액 내림), 3-7 검색·시장 필터, 3-10 새로고침; plan 1절 69행 «종목명은 GET /api/symbols/kr», «정렬은 10진 문자열 비교(D5)»; v3 5절 «v2 3절을 기준으로 아래를 바꾼다» | 종목은 코드만, 정렬·필터·새로고침이 없다. step-4 8절 4행 «응답에 종목명이 없음 → 코드만»은 plan 69행이 이미 종목명 출처를 정해 둔 것과 어긋난다. 정렬·필터·새로고침은 v3 11절·8절 어디에도 뺀 기록이 없다 | should-fix | 이 변경 | 아니오 | 높음(정렬·필터 부재), 중간(새로고침은 상단 «데이터 기준» 수동 갱신이 대신하는지 step-3 코드를 안 열어 확인 못 함) |
| S-05 | frontend/trading-web/src/pages/account/account-page.tsx:13-24 (D 영역 없음), step-4.md:143 | label:doc-claim-contradicts-code | v2 3-8·3-9 행 선택 → D 상세, 행 끝 «주문»(주문창 이동·종목 사전 선택); plan 1절 71행 «D 상세 평가금액·미실현 손익·«주문» 이동 초록»; v3 5-4 | D 영역·행 선택·«주문» 이동이 없다. 8절 «범위 밖» 행의 근거 «v3 5절에 없음»은 잘못 읽은 것: v3 5절은 바뀐 것만 적고 5-4 는 D 에서 전략 비중(3단계)·매입금액·실현 손익·52주(API 대기)만 뺐다. 남은 D 값은 표와 겹치니 빼려면 사람 승인 + v3 11절 기록 | should-fix | 이 변경 | 아니오 | 높음 |
| S-06 | frontend/trading-web/src/features/account-summary/account-summary-region.tsx:17-42, shared/api/account-detail.ts:28-37 | label:required-state-not-designed | v2 3-1 «계좌당 1장, 계좌 유형 배지(PAPER/VIRTUAL), 선택된 카드 강조, 선택은 상단 바와 동기»; plan 1절 66행 AccountResponse(모드·유형·예수금·가용·활성); plan 8-3 AS-06·open-questions FLAG-09 «실전 계좌는 계좌 카드에 «지원 안 함» 배지» | 선택 계좌 한 장만 보이고 유형 배지가 없다(디코더가 accountType 을 읽지 않음, AccountResponse.kt:16 에는 있음). KIS_LIVE·UPBIT_LIVE 계좌의 «지원 안 함» 배지가 src 어디에도 없다(검색 0건). LIVE 계좌만 있으면 «계좌 없음»이 떠서(selected-account-gate.test.tsx:70) 계좌가 있다는 사실도 안 보인다. 8절 «영역 나눔»은 A·B 합침만 적었고 카드 목록·유형·«지원 안 함»을 뺀 건 적지 않았다 | should-fix | 이 변경 | 아니오 | 높음 |
| S-07 | frontend/trading-web/src/shared/api/market-price.ts:31-43, features/stock-header/use-current-price.ts:7-13, order-form/use-order-form.ts:67, stock-header/stock-header-region.tsx:19 | label:required-state-not-designed | feature-spec 5절 «주문 D 시세 없음 — 트리거: 장 외·시세 지연 — 현재가 «-», 시장가 주문 비활성 + 안내», EDGE-06, plan 1절 75행 «없으면 «-»» | 404 만 시세 없음으로 보고, 200 이면 asOf 가 얼마나 오래됐든 현재가로 써 시장가를 연다. 현재가 쿼리에 갱신 주기가 없어 화면을 연 뒤 시세가 끊겨도 시장가가 열린 채다. 헤더 빈 상태 문구도 «-»가 아닌 «현재가 없음». 지연 판정 기준(몇 초)은 명세에 없어 사람이 정할 일 → open-questions 에 올릴 것. collector 저장소 TTL 로 오래된 스냅샷이 404 가 되는지는 MarketFeatureStore 구현을 안 열어 확인 못 함 | should-fix | 이 변경 | 아니오 | 중간 |
| S-08 | frontend/trading-web/src/shared/ui/data-region.tsx:39 (기존), features/open-orders/use-open-orders.ts:9-10, step-4.md:143 | label:required-state-not-designed | v2 0-8 «에러: 영역 본문 상단에 오류 메시지 + «다시 시도». 영역 나머지는 유지», v2 3-11 «C 에러(표 위 오류 줄 + 다시 시도)», v3 0-3(v2 0절 4상태 규칙 그대로 구속) | 상태가 error 면 본문 전체를 오류 줄로 바꿔 받아 둔 표가 사라진다. 미체결 표는 5초 폴링이라 일시 실패 한 번(재시도 소진 뒤)에 표가 통째로 사라진다. 8절 «범위 밖» 마지막 줄은 이를 범위 밖이라 했으나 v2 0-8 은 v3 0-3 이 구속하는 규칙이라 범위 밖이 아니다. 틀은 step-3 것, 이 step 의 폴링이 드러냄 | should-fix | 기존 | 아니오 | 중간(TanStack Query v5 의 다시 받기 실패 때 status=error·data 유지 동작은 문서 지식 기준, 실측 안 함) |
| S-09 | frontend/trading-web/src/shared/api/orders.ts:84-91 | label:output-format-assumption-wrong | v2 5-12 «미체결 표(PENDING/PARTIAL만)», 5-14 «상단에 «미체결 N건»» | PENDING·PARTIAL 을 두 요청으로 받아 그냥 이어 붙인다. 두 요청 사이에 PENDING→PARTIAL 로 바뀐 주문은 두 번 나오거나(같은 orderId 행 2개, 건수 +1, React key 충돌) 둘 다에서 빠질 수 있다. orderId 중복 제거가 없다. 5초 뒤 저절로 바로잡힘 | should-fix | 이 변경 | 아니오 | 중간(창이 짧음) |
| S-10 | frontend/trading-web/src/features/open-orders/open-orders-table.tsx:15-26,72-90 | label:required-state-not-designed | v2 5-14 «주문시각·종목·상태 열 정렬 가능(기본 주문시각 내림)» | 열 정렬이 없다(기본 순서는 주문번호 내림으로 대신해 뜻은 같다고 봄). 11절·8절 기록 없음. 출처 필터는 v3 6-6 이 출처 열을 숨겨 해당 없음 | should-fix | 이 변경 | 아니오 | 높음 |
| N-01 | frontend/trading-web/src/features/order-form/order-form.tsx:79 | label:doc-claim-contradicts-code | v2 5-11 «성공 알림 또는 서버 오류 메시지(폼 상단)» | 서버 오류가 입력 칸 아래·버튼 위에 나온다 | nit | 이 변경 | 아니오 | 높음 |
| N-02 | frontend/trading-web/src/features/order-form/order-confirm-dialog.tsx:48-50, open-orders/cancel-order-dialog.tsx:41-43, open-orders/open-orders-region.tsx:32 | label:doc-claim-contradicts-code | v2 5-11 «확인»/«취소», 5-16 «제목 옆 «5초 자동 갱신»» | 8절에 적은 대로 버튼을 동작 이름(«주문 접수»/«돌아가기», «주문 취소하기»/«닫기»)으로, 갱신 문구를 «5초마다 자동 갱신»(제목 아래)으로 바꿨다. 취소 대화상자에서 «취소»가 «주문 취소»와 «닫기» 두 뜻이 되는 걸 막는 근거(팀 규칙 ui-behavior 13)가 있어 위반으로 보지 않음. v2 문구를 바꾼 것이니 사람 확인 한 줄만 남길 것 | nit | 이 변경 | 아니오 | 높음 |
| N-03 | docs/features/running/trading-web-shadcn-rebuild/steps/step-4.md:26, development-plan.md:68 | label:stale-doc-after-change | 2026-11-15 사용자 결정(v3 5-2·11절 반영: 미실현 손익·누적 수익률 빼고 API 대기) | step-4 1절과 plan 1절 68행이 아직 «미실현 손익·누적 수익률»을 만들 대상(초록)으로 적고 있다. step-7 최종 대조 때 «빠진 초록 행»으로 다시 잡힐 수 있음 | nit | 이 변경 | 아니오 | 높음 |

## 2-2. step-4 8절 가정 판정

| 8절 항목 | 판정 | 근거 |
|---|---|---|
| pnlAmount·pnlRate 카드 빼기 | 위반 아님 | 사용자 결정 2026-11-15, v3 5-2·11절 반영됨. 문서 두 곳만 낡음(N-03) |
| 같은 키면 서버가 본문을 안 봄 → 내용 바뀌면 새 키 | 위반 | EDGE-01 문구와 다름, 승인 없음(S-01) |
| marketType 필수 → 종목 코드·시장 직접 입력 | 위반 | 근거가 사실과 다름(S-02) |
| 응답에 종목명 없음 → 코드만 | 위반 | plan 69행이 /api/symbols/kr 로 정해 둠(S-04) |
| 미체결 = 두 요청 합침, 주문번호 내림 | 부분 위반 | 기본 순서는 같은 뜻, 합치기 경쟁(S-09)·열 정렬 없음(S-10) |
| main.test 제한 시간 15초 | 명세와 무관 | 단언 그대로 |
| 영역 나눔(A·B 합침, 종목 조회·헤더 나눔) | 합침 자체는 위반 아님 | 카드 목록·유형·«지원 안 함»이 함께 빠진 것은 위반(S-06) |
| 가용 예수금 = 서버 availableDeposit + 식 문구 | 위반 아님 | v3 5-2, plan 67행 그대로 |
| 포지션 단위 없음, 계좌 KPI 는 baseCurrency | 위반 아님 | 응답에 통화가 없어 단위를 지어내지 않음(RULE-13) |
| 가격소스 4값 라벨, UNKNOWN «-», REDIS_STALE 마지막 값 + 시각 | 위반 아님 | plan 7절 결측 행 그대로 |
| 일별 잔고 1년 구간 + 최댓값 행 | 위반 아님 | DEC-06 은 «마지막 행». 1년보다 오래된 마지막 행은 빈 상태가 되는 한계만 있음 |
| 현재가 = features 1m 종가, 404 = 없음 | 부분 위반 | 404 처리는 맞음, «시세 지연»이 빠짐(S-07) |
| 주문 조건 DAY·GTC·IOC·FOK | 위반 아님 | v2 5-8 목록과 같음 |
| 수량·가격 평문 10진만, 문자열 전송 | 위반 아님 | RULE-03 쪽으로 안전. 실서버 수용 여부 미확인은 작성자가 적음 |
| 확인 단계·취소 버튼 문구, 미체결 보조 표기 | 위반 아님(사람 확인 권장) | N-02 |
| 원장 대사 구분 이름, gcTime 0·재시도 없음, 체결 감지 범위 | 위반 아님 | 이름 대응이 KisAccountQueryService.kt:32-33 계산과 맞음. 결과가 보이는 동안의 체결도 경고하는 건 EDGE-08 보다 보수적이고 값을 안 고침 |
| 체결·주문·취소 때 account-detail 무효화 | 위반 아님 | 예수금·홀드가 서버 값으로 다시 옴 |
| 시간 표시(현지 시각, 표시 전용) | 위반 아님 | 변환·저장 없음 |
| 범위 밖: «주문» 이동 버튼 / 종목 검색 / 폴링 실패 때 표 유지 | 셋 다 위반 | S-05 / S-02 / S-08 |

## 2-3. 명세대로 확인된 것(지적 없음)

- v3 5-3: 잠금 수량 열, 수량 칸 «매도 가능 N»(orderableQuantity), 10열. 수익률은 소수 비율로 읽음 — Position.kt:190-191 계산과 맞음
- v3 5-5·5-6 원장 대사: GET 한 건(mode=PAPER, KisAccountMode 값과 맞음), 3구분 대응, 수량 두 응답 원문, 고정 안내, 조회 전 문구, 실패 배지·다시 시도, 실행 중 비활성, LOCAL 숨김(account-page.tsx:19), EDGE-08, 고치기·«확인함» 버튼 없음(RULE-12)
- v3 5-2·DEC-06: 총자산·평가금액 = 일별 잔고 최댓값 행 + «YYYY-MM-DD 기준», 없으면 빈 상태. 미실현·누적 카드 없음
- v3 6-2·6-4·6-5: «주문 출처: 수동» 배지, 확인 요약(매도 «잠길 수량»), «체결 금액은 체결 후 확정됩니다», 메모·±1틱·빠른 비율·예상 금액 없음
- RULE-04 연타 차단(ref + 비활성), EDGE-04 비활성 계좌 폼 잠금 + 사유, EDGE-06 현재가 없을 때(404) 시장가 비활성 + 안내
- v3 6-6·6-7: 미체결 10열(출처·전략명 숨김), 취소만, PARTIAL 진행 막대 + «남은 수량 N», 5초 폴링 + 체결 SSE 무효화(openOrders 키가 orders 아래)
- RULE-07 취소 확인 대화상자, 실행 중 닫기·확인 비활성
- EDGE-03: 게이트가 계좌 id 로 본문을 새로 만들고 모든 키에 accountId. EDGE-09: 세 표 첫 열 sticky
- 계좌 없음: feature-spec 5절 77행 문구 «계좌 없음»과 같음, 스켈레톤 무한 회전 해소

## 3. 범위 밖 (안 본 것)

- 시험 파일 본문(작성자 시험 증거만 확인), step-3 셸 코드(상단 «데이터 기준» 수동 갱신·계좌 선택의 비활성 처리), Table 컴포넌트의 가로 스크롤 틀, useAccountQuery 옵션(재시도·staleTime), collector MarketFeatureStore 의 TTL, decimal·quantity 등 step-2 경계 함수, 접근성 실측
- 코드 품질·이름·구조(code-review 몫)
