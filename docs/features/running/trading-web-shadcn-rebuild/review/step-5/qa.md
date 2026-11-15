# step-5 QA 렌즈 리뷰 (test-design)

- 대상: 미커밋 step-5 변경분, 기준 HEAD `ac212c8`, `frontend/trading-web/src/**`
- 명세: `steps/step-5.md`, `screen-spec-v3.md` §4·§7·§9
- 작성자 증거: `review/step-5/test-evidence.md`(938 통과) — 전체 스위트는 다시 돌리지 않음
- 상태: 완료(2026-11-15). 소스·시험 수정 0, 되돌림 실험 0(`git diff --numstat -- frontend/trading-web/src` 11개 파일, 시작 때와 같음)
- 결론: blocker 0 · should-fix 4 · nit 7

## 직접 실행한 것

| 명령 | 결과 |
|---|---|
| `TZ=Asia/Seoul node <scratch>/probe.mjs` (순수 함수 2파일을 타입 제거로 직접 import) | 아래 Q1·Q4 근거, 페이지 경계 0·20·21·40·41건 관찰 |
| `TZ=UTC npx vitest run src/features/order-history/order-history-filter.test.ts` | 0 종료 · 17 통과 → Q6 근거 |
| `TZ=Asia/Seoul`·`UTC` `node -e` 로 `new Date("<날짜>T00:00:00.000").toISOString()` | 5자리 연도 `RangeError`, 4자리는 정상 |

관찰값(probe):

- `toOrderListFilter({fromDate:"20261-01-01"})` → `RangeError: Invalid time value`
- KST 에서 `2026-11-01`~`2026-11-15` → `createdFrom 2026-10-31T15:00:00.000Z` · `createdTo 2026-11-15T14:59:59.999Z`(명세대로)
- `pageOf(행 n, 2쪽)`: 0건 1/1·0개 · 20건 1/1·20개 · 21건 2/2·1개 · 40건 2/2·20개 · 41건 2/3·20개 (모두 맞음)
- `combineQueries([실패 갱신 5000, 성공, 실패 갱신 1000])` → `staleSince 5000`

## 발견

| ID | file:line | 빠진 엣지/실패 모드 | 등급 | 출처 | 회귀 | 확신 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| Q1 | `features/order-history/order-history-filter.ts:27-28`, `use-history-filter-state.ts:26` | 기간 칸에 5자리 연도(Chrome 날짜 입력은 연도 최대 275760 까지 받음, `max` 속성 없음)를 넣고 «조회» → `toISOString()` 이 `RangeError` 를 던짐. `apply` 안에서 터져 `setApplied` 에 못 닿으므로 요청 0·안내 0, 버튼이 조용히 아무 일도 안 함(콘솔 오류만). 시작일만·종료일만 잘못된 경우 `periodError` 도 못 거름. 시험에 잘못된 날짜 입력 칸이 없음 | should-fix | 직접 실행(probe) + 코드 읽기 | 아니오(새 코드) | 중간(함수 예외는 실행으로 확인, 브라우저 입력값 경로는 코드 읽기) | tests.md 엣지 체크리스트(잘못된 입력) · ask-and-fallback C6(조용한 실패 금지) |
| Q2 | `shared/api/tax-summary.ts:47`, `features/tax-summary/tax-summary-panel.tsx:92` | 새해 KST 0~9시에 지난해를 고르면 화면은 «끝난 연도»로 보고 `force=false` 를 보내지만 서버는 UTC 연도로 판정(`TaxSummaryCommandService.kt:49` `Clock.systemUTC()`)해 400 `TAX_YEAR_NOT_CLOSED`. §8 에 한계로 적혔으나 시계를 고정한 시험이 없음(`performance-page.test.tsx:34` 실제 시계 `THIS_YEAR`). §8 의 두 대안 밖에 싼 세 번째가 있음: force 판정만 `getUTCFullYear()` 와 비교하면 서버 판정과 항상 같아짐(연도 목록은 현지 그대로) | should-fix | 코드 읽기(프런트·백엔드) | 아니오 | 높음 | time.md(KST 고정 — 서버가 어긋남) · `label:tax-year-boundary` |
| Q3 | `features/tax-summary/recalculate-dialog.tsx:29` | 확정(FINAL) 요약을 재계산하면 서버가 상태를 초안(DRAFT)으로 되돌림(`TaxSummary.kt:74`). 대화상자는 «값이 바뀐다»만 말하고 «확정이 초안으로 바뀐다»를 알리지 않음. FINAL 요약 위에서 재계산하는 시험 없음. 기획 판단이 필요(경고 문구만 더할지, 확정 연도는 막을지) — 사람에게 물을 것 | should-fix | 코드 읽기(백엔드 엔티티) | 아니오 | 높음(서버 동작), 중간(화면 처리 방식은 사람 몫) | CLAUDE.md Financial Safety «금융 상태를 암묵적으로 바꾸지 않는다» · `label:tax-final-downgrade` |
| Q4 | `shared/api/combine-queries.ts:28` | 요청 여럿 영역에서 둘 이상 실패하면 «마지막 갱신 X 기준»이 가장 오래된 실패가 아니라 배열 첫 실패의 시각을 보임 → 실제보다 덜 낡아 보임(probe: 1000 이 아니라 5000). 시험(`combine-queries.test.ts:36`)은 실패 하나만 봄. 홈 핵심 지표(5초 폴링 미체결 + 일별 잔고)·연동 요약에서 생길 수 있음. 고침은 실패들 중 가장 작은 `dataUpdatedAt` 을 비교로 고르기(`Math.min` 금지 검사와 충돌 없음) | should-fix | 직접 실행(probe) | 아니오 | 높음 | failure-handling(성공처럼 보이는 대체값 금지) · `label:stale-timestamp` |
| Q5 | `features/home-summary/connection-summary-region.tsx:47` | 서로 독립인 두 출처(KIS 시세 WS 상태·수집 구독 상태)를 한 영역으로 묶어, 첫 요청에서 하나만 실패해도 받은 쪽 줄까지 가려지고 오류만 보임. 갱신 실패(stale) 때는 «마지막 갱신» 줄이 어느 그룹이 낡았는지 말하지 않음. 시험(`home-page.test.tsx:192`)은 재요청만 봄 | nit | 코드 읽기 | 아니오 | 중간(설계 선택일 수 있음 — 사람 판단) | `label:partial-failure` |
| Q6 | `features/order-history/order-history-filter.test.ts:36-41` | 기간 경계 시험이 기댓값을 같은 현지 시간대 함수(`new Date(2026,10,1,…)`)로 만들어 어느 시간대에서도 통과(UTC 실행 17/17 통과). KST 값(`2026-10-31T15:00:00.000Z`·`…14:59:59.999Z`)을 글자로 못박지 않아, 서비스 시간대 고정이 깨져도 시험이 못 잡음 | nit | 직접 실행(`TZ=UTC vitest`) | 아니오 | 높음 | time.md(Asia/Seoul 고정) |
| Q7 | `features/order-history/order-history-filter.ts:28` | 종료일을 `23:59:59.999` 로 보내고 서버는 `createdAt <= createdTo`. `Instant` 는 나노초·DB 는 마이크로초라 그날 마지막 1ms 미만(`.9990001`~`.999999`)에 생긴 주문은 빠짐. 다음 날 0시 미만(`<`) 비교가 맞지만 서버 계약이 `<=` 라 프런트만으로는 못 고침 | nit | 코드 읽기 | 아니오 | 중간(DB 정밀도 미확인) | `label:time-boundary` |
| Q8 | `features/order-history/order-history-csv.ts:27`, `shared/lib/csv.ts:31` | CSV 본문은 원문 그대로지만, BOM 을 붙여 겨냥한 엑셀로 열면 종목코드 `005930` → `5930`(앞자리 0 소실), 16자리 넘는 수량·금액은 지수 표기·자릿수 손실. 명세 AS-08(원문 문자열)은 지켜졌으므로 알고 받아들일지 사람 판단 | nit | 코드 읽기(엑셀 동작은 실행 안 함) | 아니오 | 중간 | `label:csv-excel-coercion` |
| Q9 | `features/order-history/use-history-filter-state.ts:25` | «조회»·«초기화» 때 1쪽으로 돌리는 동작을 보는 화면 시험이 없음(구분 변경 때만 `history-page.test.tsx:307`). 쪽 번호가 끝으로 맞춰지는(clamp) 동작 때문에 `setPage(1)` 을 빼도 대부분 초록일 것으로 추정 — 변이는 돌리지 않음 | nit | 코드 읽기 | 아니오 | 낮음(추정, 미실행) | tests.md(관찰 가능한 동작을 시험) |
| Q10 | `features/tax-summary/use-tax-summary.ts:18` | 연타 보호가 컴포넌트 ref·관찰자 상태라, 재계산 중 탭을 «포트폴리오»로 옮겼다 돌아오면(탭 패널이 내려가면) 버튼이 다시 켜져 두 번째 POST 가 나갈 수 있음. 서버가 409 로 거절해 오류 줄로 보이므로 데이터 피해는 없음. 탭 패널이 실제로 내려가는지는 확인 안 함 | nit | 코드 읽기 | 아니오 | 낮음 | `label:double-submit` |
| Q11 | `features/equity-chart/equity-series.ts:37-38` | 최저·최고 원문이 달라도 좌표(double)가 같으면 눈금 하나에 최고값 라벨만 남음(16자리 넘는 총자산에서만). 현실 금액에선 안 생김 | nit | 코드 읽기 | 아니오 | 높음(논리), 영향 매우 낮음 | DEC-03(축 라벨 서버 원문) |

## 덮여 있음 — 발견 없음

| 엣지 | 근거 |
|---|---|
| 페이지 경계 0·20·21·40·41·45건, 범위 밖 쪽 번호 | probe 관찰 + `order-history-filter.test.ts:87-111` · `history-page.test.tsx:278` |
| 시작일 > 종료일, 같은 날, 한쪽만 | `order-history-filter.test.ts:57-72` · `history-page.test.tsx:243` |
| CSV 따옴표·CR·쉼표·열 머리·BOM 3바이트·수식 방어(`= + - @ 탭 CR`)·숫자 칸 음수·칸 수 불일치 거부·필터 전체 행·구분 필터 | `csv.test.ts` · `order-history-csv.test.ts` · `history-page.test.tsx:437-520`. 숫자 칸은 디코더가 `^[+-]?\d+(\.\d+)?(e…)?$` 만 받아(`decimal.ts:21`) 수식 문자로 시작할 수 없음 |
| 일별 잔고 0건(차트·KPI 빈 상태)·1건(점 1개) | `performance-page.test.tsx:98,165` · `home-page.test.tsx:105,229` · `equity-chart.test.tsx` |
| 계좌 전환 경쟁 | 계좌 게이트가 계좌 id 로 키를 줘 필터·쪽·펼침 상태가 새로 시작(`selected-account-gate.tsx:17`), 모든 키에 accountId · `history-page.test.tsx:579` · `performance-page.test.tsx:212` |
| 세금 연도 전환 경쟁·404 `TAX_SUMMARY_NOT_FOUND` 와 다른 404 구분·모르는 상태 값 | `performance-page.test.tsx:323,339` · `tax-summary.test.ts:52-68` |
| 세금 확인 전 POST 0·연타 1·force 지난해/올해 | `performance-page.test.tsx:411-505`(작성자 변이 3건 확인) |
| 요청 여럿 영역에서 실패한 것만 다시 요청 | `combine-queries.test.ts:58` · `home-page.test.tsx:134` |
| 주문 상태 목록과 서버 enum 일치 | `OrderStatus.kt`(PENDING·PARTIAL·FILLED·CANCELLED·REJECTED) = `ORDER_STATUSES` |
| 오류·로딩 중에도 연도 선택이 남음 | `data-region.tsx:79` 머리줄의 작업 칸은 상태와 무관하게 렌더 |

## 넘길 곳

| 내용 | 갈 곳 |
|---|---|
| Q1·Q4·Q6·Q9 고침과 시험 | Maker(`bugfix`) |
| Q2·Q3·Q5·Q8 은 기획·처리 방식 판단 포함 | 사람 확인 후 Maker |
| 백엔드 세금 판정이 `Clock.systemUTC()`(time.md 의 KST 고정과 어긋남), `TaxYear` 시작·끝도 UTC 인지 확인 필요 | 이 레포 백엔드(FLAG-01, step-5 범위 밖) — devkit 아님 |
