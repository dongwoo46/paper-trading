# Step 5 — 조회 화면

> 구현 step 하나. state.md 로드맵의 5행에 대응합니다. 계획 블록(1~4)은 착수 전, 기록 블록(5~8)은 진행 중 순서대로 채웁니다.
> 막힘·변경은 §8 에 적고, 새 step 이 필요하면 state.md 변경 이력에 올립니다.

---

## 0. Metadata

| Field | Value |
|---|---|
| Step | 5 |
| Title | 조회 화면 (거래 내역, 포트폴리오·성과, 홈) |
| Feature | trading-web-shadcn-rebuild |
| Based on | development-plan §1(거래 내역·성과·홈 행), §2 D5·D7·D8·D9·D14, §4-1(2·3·10·12·15·17~21행), §5-5, §6 1~4·4-1·4-2·8·9·EDGE-02·03·09행, §8-2 DEC-02·03·06·07; screen-spec-v3 §0·§4·§7·§9·§11; v2 사양(`.worktrees/ds-lab/design-lab/_shared/SPEC.md`) §2·§4·§6; feature-spec RULE-03·05·07·08·13; step-4 §8(일별 잔고 `pnlAmount` 뜻, 조회 구간, 가격·시간 표시) |
| Status | 완료 — 리뷰 패널 1회차(판정 가능, 막음 0) 뒤 수정 회차 1, 메인 세션 재검증(build·lint 0, 958 통과: Node 26·TZ=UTC·Node 20.19.0). 세금 상태 값은 사람 결정으로 확정(§8) |
| Owner | Maker |

---

**━━ Plan block (착수 전) ━━**

## 1. Goal and scope  (plan)

- Builds: `/history`(거래 내역), `/performance`(포트폴리오·성과), `/`(홈) 세 화면의 본문. step-3 자리 컴포넌트를 실제 영역으로 바꾼다.
- 거래 내역(v3 §7): A 필터(기간 → `createdFrom`·`createdTo`, 종목 → `ticker`, 상태 → `status`, 구분 매수/매도는 받은 목록을 화면에서 거름. 계좌는 상단 선택 계좌) · C-1 주문 이력 표(OrderResponse 열, 20건씩 화면 페이지, 서버 페이징 없음) · 행 펼침 연결 체결(`GET …/orders/{id}/executions`, 펼칠 때만 요청) · D CSV 내려받기(받은 문자열 그대로, AS-08).
- 포트폴리오·성과(v3 §9): 탭 «포트폴리오»/«세금 요약».
  - 포트폴리오 A KPI: 총자산·현금(일별 잔고 기준일 최댓값 행 + «YYYY-MM-DD 기준», 없으면 빈 상태, DEC-06), 포지션 수(포지션 개수). B 자산 추이(shadcn chart·recharts, 좌표는 `chart-coordinate.ts` 만, 라벨·툴팁은 서버 원문, DEC-03, KOSPI 비교선 없음 부분 경고).
  - 세금 요약: 연도 선택(최근 6년), 요약 표(서버 필드 `totalRealizedPnl`·`taxablePnl`·`estimatedTax`·`status`·`computedAt`), «세금 재계산»(확인 단계 → POST, 실행 중 비활성, READY/RUNNING/FAILED 표시, FAILED 는 오류 줄 + 재계산).
- 홈(v3 §4): B KPI(총자산 기준일 값, 예수금 실시간, 미체결 주문 수 = PENDING·PARTIAL 개수) · C 연동·수집 요약(KIS 시세 WS 상태 + 수집 연결 상태, 클릭 시 해당 화면 이동) · E 자산 추이(포트폴리오 B 와 같은 영역 컴포넌트 재사용).
- 사람 결정(2026-11-15, 이 step 착수 전 팝업): 포트폴리오 A «총 손익»·홈 B «누적 손익» 은 일별 잔고 `pnlAmount` 의 서버 뜻이 «총자산 − 예수금»이라 빼고 API 대기(step-4 계좌 화면과 같은 기준). v3 §4·§9·§11 갱신.
- Scope (where this step stops): v3 §11 «홈»·«거래 내역»·«포트폴리오·성과» 행의 영역은 만들지 않는다(시장 지수, 오늘 손익·현금 비중·오늘 체결 건수, 최근 체결, 알림, 거래 KPI 5개, 사유·메모·합계 행·상태 이력, 체결 이력 탭, 종목별 손익 탭, 투자금액, 기간 수익률, 섹터·기여도·위험 지표, KOSPI 비교선, 총 손익·누적 손익). 3단계 이후 영역(출처 필터·전략 선택·전략 자동 비중·엔진 상태·관심 종목·승인 대기)도 없음.
- 범위 밖: 백엔드 수정(FLAG-01), 브로커·수집 화면(step 6), step-4 후속(findings 원장).

---

## 2. Approach (how, in what order)  (plan)

1. 백엔드 응답 대조 먼저(RISK-02): 쓰는 API 의 DTO 소스를 읽어 fixture 를 만든다. 주문 목록 필터 파라미터(OrderController.kt:57-73), 주문별 체결(OrderController.kt:90-104, OrderResponse.kt:65-71), 일별 잔고(step-4 디코더 재사용), 세금 요약 조회·재계산(TaxSummaryController.kt:21,28,47, TaxSummaryDto.kt:9-18, 상태 enum), KIS WS 상태·구독 상태(step-3 디코더 재사용 여부 확인). 계획 §4-1 과 어긋나면 멈추고 보고.
2. 시험 먼저: §4 기준마다 Red 를 확인한 뒤 구현. 금액·수량은 step-2·4 경계 계층(무손실 파싱·`formatWon`·`formatDecimal`·`formatRateFraction`·`datetime`·`DataRegion`·`staleSince`) 재사용, 새 산술 금지(FLAG-04). 합계·합산 없음.
3. 계층(D7): 화면 `src/pages/{history,performance,home}` → 영역 `src/features/{order-history,equity-chart,tax-summary,home-summary}` → `src/shared/api`(새 디코더·`query-keys`). 모든 Query 키에 accountId(EDGE-03), 거래 내역은 필터 값도 키에 포함.
4. 자산 추이: 일별 잔고 조회 구간은 step-4 와 같은 «오늘까지 1년», 서버 정렬 보장이 없어 `businessDate` 오름차순으로 정렬(문자열 날짜 비교). Number 는 `chart-coordinate.ts` 반환값만 차트에 들어감. 홈·포트폴리오가 같은 Query 키를 써 요청 1건으로 공유.
5. 세금 재계산: 확인 대화상자 없이는 POST 0, 연타 POST 1, 성공 → 해당 연도 키 무효화. 연도 전환 중 옛 응답이 새 연도를 덮지 않음. 재계산은 서버가 같은 결과를 다시 만드는 동기 작업이라 멱등키 대상 아님(주문과 다름). 실패 표시는 «다시 시도» 로 충분. 이 판단이 DTO 대조에서 틀리면(재계산이 누적·부작용을 남기면) 멈추고 보고.
6. CSV: 열 머리 = 표 열 머리, 값 = 디코더가 넘긴 원문 문자열(가공·반올림 없음), 쉼표·따옴표·줄바꿈은 RFC 4180 따옴표 처리, 엑셀 한글을 위해 UTF-8 BOM. 내려받는 범위 = 지금 필터에 걸린 전체 행(페이지 아님).
7. 4상태: 영역마다 `DataRegion`(로딩·빈·에러 «다시 시도»·정상, 받아 둔 값이 있는 갱신 실패는 `staleSince`).
8. shadcn 프리미티브가 더 필요하면 `npx shadcn@4.23.0 add <이름>`(chart·tabs·select 등, D15 생성물 검사 통과 확인). recharts 추가는 `--save-exact` 3.10.1 + Node 20 엔진 확인(D9·D12).

---

## 3. Dependencies  (plan)

- Previous step: step-4 (원장 화면, 커밋 `288a645`·`7ce7b31`)
- Prerequisites: 백엔드 DTO 대조가 계획 §4-1 과 맞을 것(아니면 멈추고 보고)

---

## 4. Completion criteria  (plan)

- [x] 세 화면의 영역·열 머리·문구가 v3 §4·§7·§9 와 일치, v3 §11 의 뺀 영역(총 손익·누적 손익 포함)은 렌더 안 됨(렌더 시험) — 단 세금 «상태» 값은 §8 «계획과 다른 점»
- [x] 결정분 부재: 홈 최근 체결·거래 내역 체결 이력 탭(DEC-07), 기간 수익률(DEC-02), 총 손익·누적 손익(2026-11-15 결정)
- [x] 모든 데이터 영역 4상태(로딩·빈·에러 재요청·정상), 일별 잔고 없음 → KPI 빈 상태·차트 빈 상태(DEC-06)
- [x] 금액·수량: 디코더 golden(숫자 토큰·문자열·`1E-8`·20자리 원문 보존), 소스 검사(float 변환 0건, 허용 목록 그대로)
- [x] 차트(DEC-03): 툴팁·축 라벨 텍스트가 서버 원문 문자열과 일치, 좌표 함수 외 Number 변환 0
- [x] 거래 내역: 필터 값이 요청 파라미터로 나감, 구분 필터는 요청 없이 거름, 20건 페이지, 행 펼침 때만 체결 요청 1건, CSV 내용이 원문 문자열과 일치(따옴표 처리 golden)
- [x] 세금: 확인 없이 POST 0, 연타 POST 1, 실행 중 비활성, FAILED 오류 줄 + 재계산, 연도 전환 경쟁(EDGE-03 같은 꼴)
- [x] 홈 C: 상태 줄 클릭 시 브로커·수집 화면 이동, 미체결 주문 수는 두 상태 응답 개수
- [x] EDGE-03(계좌 전환 중 옛 응답), EDGE-09(좁은 폭 표 열 개수 동일), axe-core 위반 0(색 대비 제외)
- [x] `npm run build`·`npm run lint`·`npm test -- --run` 모두 0 종료(Node 20.19.0 포함)

---

**━━ Record block (진행 중 순서대로) ━━**

## 5. Work log  (record)

1. 근거 읽기: 이 step §1~4, step-4 §5·§8, 계획 §1·§2(D4~D9·D14)·§4-1·§6·§7·§8, v3 §0·§4·§7·§9·§11, v2 사양 §2·§4·§6(정보 구조·문구만, ds-lab 화면 코드는 안 열음), 새 앱 지침·UI 가이드. 백엔드 DTO 를 먼저 읽음: `OrderController.kt`(목록 필터·주문별 체결)·`OrderResponse.kt`(ExecutionResponse)·`OrderQueryService.kt`/`OrderRepositoryImpl.kt`(기간은 `createdAt <= createdTo`)·`TaxSummaryController.kt`·`TaxSummaryDto.kt`·`TaxSummaryCommandService.kt`·`TaxSummaryQueryService.kt`·`TaxSummary.kt`·상태 enum 3종(`TaxSummaryStatus`·`TaxSummaryRunStatus`·`OrderStatus` 등)·예외 코드(`CommonApiExceptions.kt`). 일별 잔고·KIS WS 상태·구독 상태는 step-3·4 디코더 그대로(fixture 로 재확인). 계획 §4-1 의 경로·필드와 어긋난 것은 세금 «상태 값» 1건(§8 1행).
2. 의존성: `npx shadcn@4.23.0 add chart tabs`(생성물 `chart.tsx`·`tabs.tsx`, 쓰지 않는 `card.tsx` 는 지움), `recharts` 는 생성기가 `^3.8.0` 으로 넣은 것을 `npm install recharts@3.10.1 --save-exact` 로 고정(엔진 `node >=18`, Node 20.19.0 시험 통과로 확인).
3. 시험 먼저, 층 순서(묶음마다 구현 없이 돌려 Red 확인 뒤 구현):
   - 경계 층: `orders`(`fetchOrders` 필터 파라미터·`fetchOrderExecutions`) · `tax-summary`(디코더 golden·404 NOT_FOUND→null·force 본문·연도 목록) · `daily-balances` 정렬 · `query-keys` · `combine-queries`(요청 여럿 영역의 4상태) · `csv`(RFC 4180·BOM·수식 방어).
   - 영역 순수 함수: `order-history-filter`(기간 → ISO·구분 거름·20건 페이지) · `order-history-csv`(열 머리 단일 출처) · `equity-series`(점·Y 축 눈금과 원문 되찾기).
   - 차트: `EquityChart`·`EquityTooltip`(축 라벨·툴팁이 서버 원문).
   - 화면: 거래 내역 · 포트폴리오·성과(탭, 세금 포함) · 홈.
4. 계층(D7): `src/pages/{history,performance,home}` → `src/features/{order-history,equity-chart,daily-balance,portfolio-summary,tax-summary,home-summary}` → `src/shared/api`(`tax-summary`·`combine-queries`·`orders`·`daily-balances`·`query-keys`)·`src/shared/lib/csv.ts`.
5. 재사용: `DataRegion`(4상태·`actions`·`staleSince`)·`RegionBody`(행 펼침 체결)·`SelectedAccountGate`·`useAccountQuery`·`useAccountDetail`·`usePositions`·`useOpenOrders`·`latestDailyBalance`·`toChartCoordinate`·`formatWon`/`formatDecimal`/`formatAmount`·`ORDER_*_LABEL`·`KpiItem`·`ToneText`·`ALIGN_CLASS`·`STICKY_FIRST_COLUMN`·`ErrorNotice`·`AlertDialog`·`NativeSelect`·shadcn `Table`·`Badge`·`Button`·`Input`·`Label`. step-4 `AssetOverviewRegion` 의 일별 잔고 쿼리를 `useDailyBalances`/`useLatestBalance` 로 뽑아 홈·포트폴리오·계좌 화면이 같은 키로 요청 한 건을 공유(동작 그대로).
6. 새 산술 없음(합계·합산·비중·차이 계산 0). 페이지 수는 나머지 연산·비교만 써 소스 검사의 `Math.` 금지를 지킴(첫 구현에 `Math.max` 를 써 검사에 걸려 비교로 고침).
7. 함수 40줄: 새·수정 소스 함수·컴포넌트 길이를 AST 로 재 초과 4곳(`ConnectionSummaryRegion`·`OrderHistoryFilterForm`·`OrderHistoryView`·`TaxSummaryContent`)을 나눠 최종 초과 0.
8. 변이 확인 3건(각각 원복): 세금 재계산 연타 보호 제거 → «연타해도 POST 1건» 실패(처음 시험은 대화상자가 닫혀 연타가 닿지 않아 통과했음 → 한 act 안에서 두 번 누르도록 시험을 고친 뒤 실패 확인) / 재계산 force 를 항상 false 로 → «끝나지 않은 과세연도 force=true» 실패 / 필터 그대로 «조회» 의 다시 받기 제거 → 2시험 실패.
9. rule-pointer(새·수정 소스): ui-common·time·common·security-privacy-config·failure-handling. 이 step 에서 걸리는 확인 항목: FH1(주문·돈을 만드는 POST 의 멱등키) — 세금 재계산 POST 는 주문·돈을 만들지 않고 서버가 (계좌, 연도) 자연 키로 요약 한 건을 덮어쓰므로(`findByAccountIdAndTaxYear` 후 갱신·없으면 생성) 해당 없음(계획 §2 5항 판단과 일치). 나머지(비밀·웹훅·SQL·로그)는 해당 코드 없음.
10. 리뷰 수정 회차 1(`review/step-5/panel.md`, 사람이 고른 항목만): 정확성 P01(날짜 칸 `max=9999-12-31` + `periodError` 가 형식·달력 날짜를 검사해 안내 문구, 폼 `noValidate` 로 브라우저 말풍선 대신 한 곳의 문구)·P02(재계산 진행 = `mutationKey` + `useIsMutating`, 연도 선택은 탭을 품은 `PerformanceTabs` 의 `useTaxYearSelection` 으로 올림)·P03(`combineQueries` 의 `staleSince` = 실패들 중 가장 오래된 시각)·P05(재계산 force·안내 판정 = 서버와 같은 UTC 연도, 연도 목록은 현지)·P07(기간 오류 문구 = «조회 시도 여부» 상태 + 렌더 중 `periodError` 계산) · P06(확정 요약 재계산 대화상자에 «확정된 요약이 초안으로 바뀝니다.») · 시험 P04·P10~P15. P04 방법 = 시험 시간대를 `src/test/global-timezone.ts`(vitest `globalSetup`)로 Asia/Seoul 고정 + 기간·시각 기댓값을 KST 글자로 못박음(근거: 시간 규칙이 서비스를 KST 하나로 고정하고, 시험 시간대를 고정해야 CI(UTC)에서도 같은 값이 나오며, 글자 기댓값은 «날짜만 쓴 `new Date("2026-11-01")`» 같은 UTC 해석 회귀를 어느 기계에서나 잡음). 시험 먼저 Red 13건 확인 뒤 구현. P08·P09·P16~P34 는 고치지 않음(findings 로).

## 6. Verification  (record)

| What | How it was checked | Result |
|---|---|---|
| Red 확인 | 묶음마다 구현 전 `npx vitest run <묶음>` | 거래 내역 API 8건 실패 · 경계 신규 6파일 import 실패(`tax-summary`·`csv`·`combine-queries`·영역 순수 함수 3종 포함)·`daily-balances` 2건·`query-keys` 4건 실패 · 거래 내역 화면 35건 · 포트폴리오·성과 + 홈 49건 · 차트 4건(축 라벨; 처음엔 recharts 3.10 의 눈금 클래스 이름이 달라 시험 선택자를 고친 뒤 Green) 실패 |
| v3 §4·§7·§9 영역·열 머리·문구, §11 부재 | `history-page.test`(열 머리 12개·필터 5칸·체결 이력/종목별 손익 탭·KPI·합계 행·출처/전략/사유/메모 부재), `performance-page.test`(탭 2개·세금 열 머리 5개·총 손익·투자금액·기간 수익률·섹터·기여도·위험 지표 부재), `home-page.test`(영역 3개·시장 지수·누적/오늘 손익·현금 비중·오늘 체결·최근 체결·알림·전략·관심 종목·승인 부재) | 통과 |
| 4상태 | 영역마다 로딩(응답 보류)·빈·에러(«다시 시도» 재요청 횟수)·정상: 주문 이력·체결 펼침·포트폴리오 요약·자산 추이·세금 요약·핵심 지표·연동·수집 상태. 일별 잔고 없음 → 요약·핵심 지표 KPI «-» + 빈 상태 문구(기준일 없음)·차트 빈 상태(DEC-06). 요청이 여럿인 영역은 실패한 것만 다시 요청 | 통과 |
| 금액·수량 golden, 소스 검사 | `orders`·`tax-summary`·`order-history-csv` 시험(숫자 토큰·`1E-8`→평문·20자리 원문 보존), `src/test/guards`(float 변환 0건, 허용 목록 2파일 그대로) | 통과 |
| 차트(DEC-03) | `equity-chart.test`: X 축 눈금 = 기준일 원문, Y 축 눈금 = 최저·최고 원문(자리 구분만, `1,610,000.5000` 자릿수 유지, 20자리 정수 `12,345,678,901,234,567,890.12`), 툴팁 원문, 점 모양이 아닌 값은 그리지 않음, 점 1개 가능. `equity-series.test`: 좌표 변환은 `toChartCoordinate` 결과만, 최저·최고는 문자열 비교 | 통과 |
| 거래 내역(§7) | 필터 값이 `createdFrom`·`createdTo`·`ticker`·`status` 로 나감(현지 날짜 → 0시/23:59:59.999 ISO), 바꾸기만 하면 요청 0·«조회» 로 요청, 같은 조건 «조회» 는 다시 받기, 구분은 요청 없이 거름(파라미터에 안 실림), 시작일 > 종료일 은 요청 없이 안내, «초기화», 45건 → 20·20·5 + «총 45건»·이전/다음, 구분 바꾸면 1쪽, 펼치기 전 체결 요청 0·펼칠 때 해당 주문 1건·접기·«체결 없음»·실패 재시도, CSV 내용(열 머리·원문·BOM·수식 방어·필터 전체 행·구분 필터 적용) | 통과 |
| 세금(§9-2) | 올해부터 6년·기본 올해, 열 머리 5개와 값, 연도 전환 경쟁, 404 NOT_FOUND → 빈 상태 + 재계산 가능, KIS 모의 → 요청 없이 안내, 확인 전 POST 0, «닫기» 0, 확인 시 POST 1(지난 연도 force=false·올해 force=true), 연타 1건·실행 중 «재계산 중…» 비활성·연도 잠금, 성공 → 그 연도 GET 다시, 500 → 대화상자 닫힘 + 오류 줄 + «다시 시도» 가 확인 단계를 다시 엶, 409 오류 줄 | 통과, 변이 3건 실패 확인 |
| 홈 C·KPI | 상태 줄 링크 `/broker`·`/collector`·클릭 시 화면 이동, 연결 보고 없음 문구, 미체결 주문 수 = PENDING·PARTIAL 두 요청 응답 개수(3), 총자산 기준일 최댓값 행·예수금 서버 값 | 통과 |
| 요청 공유 | 홈·포트폴리오에서 일별 잔고 GET 1건(KPI·차트 같은 키), 세금 탭은 열릴 때만 요청 | 통과 |
| EDGE-03 | 거래 내역(주문 이력)·포트폴리오(일별 잔고) 계좌 전환, 세금 연도 전환(옛 연도 늦은 응답) | 통과 |
| EDGE-09 | 주문 이력 표: `overflow-x-auto` 틀 + 첫 열 `sticky left-0`, 열 머리 12개 고정 | 통과 |
| axe-core 위반 0(색 대비 제외) | 거래 내역(체결 펼침 포함)·포트폴리오(차트)·세금 탭(재계산 확인 대화상자 포함)·홈 | 통과 |
| 전체 시험 (Node 26) | `npm test -- --run` 순차 6회 | 6회 모두 66개 파일 · 938 통과(착수 전 56개 파일). 그중 1회는 통과 수는 같은데 «Errors 1 error» 가 따로 떴고 나머지 5회는 깨끗(아래 §8) |
| build·lint (Node 26) | `npm run build`·`npm run lint` | 모두 0 종료(`tsc -b` 포함). 빌드에 번들 500kB 초과 경고(recharts) — 오류 아님 |
| Node 20.19.0 | `npx -y node@20.19.0 node_modules/vitest/vitest.mjs --run` | 0 종료(66개 파일 · 938 통과) |
| 함수 길이 | AST 로 새·수정 소스 함수·컴포넌트 줄 수 | 40줄 초과 0 |
| 리뷰 수정 회차 1 — Red | 구현 전에 새·고친 시험만 돌림 | 13건 실패(P01 기간 형식 6 + 화면 2(`max`·5자리 연도) · P07 1 · P03 1 · P02 1 · P05 1 · P06 1), 시험 쪽 P04·P10~P15 는 기존 구현에서 통과(시험 강화) |
| 리뷰 수정 회차 1 — 변이 | 의도한 회귀를 한 번씩 넣고 해당 시험만 실패하는지 본 뒤 원복(복사본과 diff 로 원복 확인) | P04: 시작일을 `new Date("YYYY-MM-DD")`(UTC 해석)로 바꾸면 필터·화면 기간 시험 실패, 시간대 고정을 빼고 `TZ=UTC` 로 돌리면 5건 실패(고정이 있으면 `TZ=UTC` 에서도 통과) / P13: 최저·최고를 문자열 비교로 바꾸면 신규 2건 실패 / P14: 조회 끝 날짜를 UTC 날짜로 바꾸면 가짜 시계 시험 실패 / P10: 값 바꿈 즉시 조회로 바꾸면 «조회를 눌러야 나감» 실패 / P11·P12: 로딩 중 `status` 를 성공으로 바꾸면 자산 추이(성과·홈)·세금 로딩 시험 실패 / P15: 계정·연도를 키에서 빼도 계좌 전환 두 시험은 통과(React Query 가 옛 요청을 취소해 구조상 덮이지 않음, 고정 대기를 «진행 중 요청 없음» 대기로 바꾼 것까지만 확인), 세금 연도 시험은 실패하나 앞 단계 대기에서 실패 |
| 리뷰 수정 회차 1 — 전체 | `npm run build`·`npm run lint`·`npm test -- --run`(Node 26) · `npx -y node@20.19.0 node_modules/vitest/vitest.mjs --run` | 모두 0 종료, 66개 파일 · 958 통과(회차 전 938, +20) 두 Node 모두 |
| 시험 개수 | 새 시험 파일 10개 159건(`tax-summary` 13·`csv` 17·`combine-queries` 7·`order-history-filter` 17·`order-history-csv` 5·`equity-series` 8·`equity-chart` 8·`history-page` 35·`performance-page` 32·`home-page` 17) + 기존 3파일에 추가(`orders` +8·`daily-balances` +2·`query-keys` +5) | 통과 |

## 7. Result  (record)

- Done: 거래 내역(필터·주문 이력 표·20건 페이지·행 펼침 연결 체결·CSV 내려받기), 포트폴리오·성과(탭: 포트폴리오 요약 KPI·자산 추이 차트 / 세금 요약 연도 선택·요약 표·재계산 확인), 홈(핵심 지표·연동·수집 상태·자산 추이) 세 화면 본문. 실제 영역은 모두 `DataRegion` 4상태.
- 주의: 커밋 안 함(메인 세션 검토 후 커밋). 실제 백엔드를 띄워 본 확인은 없음 — 응답 모양은 DTO 소스 대조와 fixture 로만 확인. 차트는 jsdom(recharts 초기 크기 320×200)에서만 그려 봄 — 실제 폭·모양·색은 사람 화면 확인 몫(step-7).
- Changed files: 보고(마지막 메시지)에 목록. 기존 파일 수정은 `shared/api/{orders,daily-balances,query-keys}(.test)`·`account-summary/asset-overview-region`(일별 잔고 쿼리를 공용 훅으로)·`test/fixtures/backend-responses`·세 화면 자리 파일·`package.json`/lock(recharts 3.10.1 정확 고정).

## 8. Problems found  (record)

| Problem | How it was handled |
|---|---|
| 포트폴리오 «총 손익»·홈 «누적 손익» 의 출처 `pnlAmount` 가 서버 뜻 «총자산 − 예수금»(step-4 §8 1행) | 사람 결정(2026-11-15, 착수 전 팝업): 빼고 API 대기. v3 §4·§9·§11 갱신 |
| 세금 요약 «상태» 가 계획·v3 §9-2 의 READY/RUNNING/FAILED 가 아님: 응답 `status` 는 `DRAFT`·`FINAL` 두 값뿐(`TaxSummaryStatus.kt`, 재계산하면 항상 DRAFT). `RUNNING`·`SUCCESS`·`FAILED` 는 서버 내부 실행 기록(`TaxSummaryRunStatus`)이라 API 로 안 나옴 | 임시 구현(되돌리기 쉬움, 사람 확인 요청): 요약 표 «상태» = «초안»/«확정»(서버 값 그대로 번역), RUNNING = 재계산 요청이 진행 중인 동안 버튼 «재계산 중…»·연도 잠금, FAILED = 재계산 POST 가 실패(500 `TAX_SUMMARY_COMPUTE_FAILED`·409 `TAX_SUMMARY_ALREADY_RUNNING` 등)했을 때의 오류 줄 + «다시 시도»(확인 단계를 다시 엶). 추천: v3 §9-2·§9-3 문구를 «상태 초안/확정, 재계산 중·실패는 요청 결과로 표시» 로 고침(기획 변경이라 이 step 에서 안 고침) |
| 세금 재계산이 종료되지 않은 과세연도(올해 이후)는 `force=true` 일 때만 받음(`TaxSummaryCommandService.kt`, 아니면 400 `TAX_YEAR_NOT_CLOSED`) — 계획·v3 에 없는 요청 본문 | 올해(현지)·미래 연도는 확인 대화상자에 «아직 끝나지 않은 과세연도라 강제 재계산으로 실행하며, 결과는 확정 전 초안입니다» 를 보이고 `{force:true}`, 지난 연도는 `{force:false}`. 상수 한 곳(`isTaxYearUnclosed`). 한계: 서버는 UTC 연도로 판정해 새해 0~9시(KST)에 지난해를 고르면 400 이 올 수 있음(오류 줄로 보임). 사람 확인 요청(추천: 이대로 — 대안은 올해 연도의 재계산을 막는 것이나 서버가 허용하는 기능을 가림) |
| 세금 재계산이 «단순 재계산» 인지 확인(착수 지시: 누적·부작용이면 멈춤) | 소스 확인 결과 단순 재계산: Settlement 집계(DB)로 합계·과세 대상·예상 세액을 새로 계산해 (계좌, 연도) 요약 한 건을 덮어씀(없으면 생성), 같은 입력이면 같은 결과, 합산 누적 없음. 부작용은 실행 기록 행(`TaxSummaryRun`, 시작·성공/실패 감사용)이 호출마다 하나 쌓이는 것뿐이며 원장·잔고·주문을 바꾸지 않음 → 멈추지 않고 진행, 멱등키 대상 아님(계획 §2 5항 판단 유지) |
| 세금 요약은 LOCAL 계좌만(`INVALID_ACCOUNT_MODE_FOR_TAX_SUMMARY` 400), 요약이 없으면 404 `TAX_SUMMARY_NOT_FOUND` — 계획에 없음 | KIS 모의 계좌는 요청 없이 «세금 요약은 LOCAL 계좌에서만 제공합니다» 안내(영역 제목 유지·재계산 버튼 없음). 404 중 `TAX_SUMMARY_NOT_FOUND` 만 «아직 계산된 세금 요약이 없습니다» 빈 상태(재계산 가능), 다른 404(계좌 없음 등)는 오류 |
| 주문 목록 기간 필터: 서버는 `createdAt <= createdTo`(Instant) | 종료일은 현지 그날 23:59:59.999 의 ISO 시각, 시작일은 현지 0시. 시작일 > 종료일 은 서버가 오류로 거부하므로 요청 전에 막고 안내. 기간 기본값은 «전체»(프리셋 오늘/1주/1개월/3개월 은 v3 §7 에 없어 안 만듦) |
| 계획에 없는 사소한 정함(되돌리기 쉬움) | 구분(매수/매도) 선택은 요청이 없으므로 «조회» 없이 바로 적용·기간/종목/상태는 «조회» 때 적용 · 행 펼침 버튼은 주문번호 칸에 둠(열 머리 12개 유지) · 체결 펼침 열은 v2 §6-11(체결번호·체결시각·수량·체결가) · CSV 값은 디코더 원문(구분·상태는 `BUY`·`PENDING` 같은 코드, 시각은 ISO 원문, 값 없으면 빈 칸), 수식 방어는 AS-08 의 `=`·`+`·`@` 에 `-`·탭·CR 을 더함(텍스트 칸만, 숫자 칸 음수는 그대로), 파일 이름 `orders-YYYY-MM-DD.csv` · 자산 추이는 기간 전환 없이 조회 구간(오늘까지 1년) 전체, Y 축은 최저·최고 눈금 2개(축 라벨을 서버 원문으로 되찾기 위해), 단위 없는 숫자 표기(`formatWon`) · 포트폴리오·홈 KPI 는 일별 잔고가 없을 때 영역 전체를 빈 상태로 바꾸지 않고 총자산·현금을 «-» + 빈 상태 문구로 두어 포지션 수·예수금·미체결 수는 계속 보임 · 홈 C 는 계좌 게이트 안에 둠(계좌가 없으면 «계좌 없음» 만) · 홈 «미체결 주문 수» 는 미체결 표와 같은 5초 폴링 쿼리를 공유 · 세금 기본 연도는 올해 |
| 시험 중 시험 쪽 잘못 3건을 고침(코드가 아니라 시험의 오류) | 홈 «뺀 영역» 시험의 정규식이 «미체결 주문 수» 의 «체결» 에 걸림(→ «오늘 체결» 로 좁힘), 홈 상태 줄 시험이 «연결됨» 여러 줄에 걸림(→ 줄 전체 문구로), 연동 상태 «다시 시도» 시험은 셸이 같은 쿼리를 먼저 불러 첫 실패가 사라짐(→ 고장 여부를 시험이 정함). 모두 새 시험 파일 안의 일이라 기존 단언 약화가 아님 |
| 부하 속 전체 스위트에서 «45건 → 20·20·5» 시험이 5초 초과(전체 스위트를 동시에 3벌 돌렸을 때만, 1벌씩 돌리면 통과) | step-4 선례대로 이 시험의 제한 시간만 15초(단언 그대로, `devkit:test-change` 사유 주석). axe 시험 4개(거래 내역·포트폴리오·세금 탭 대화상자 포함·홈)는 처음부터 같은 선례로 15초. 3벌 동시 실행에서 같이 5초를 넘긴 기존 시험(`positions`·`account-cards`·`symbol-picker`·`order-page`)은 step-4 소유라 손대지 않음 |
| 전체 시험 순차 6회 중 1회에서 통과 수와 별개로 «Errors 1 error»(처리 안 된 오류) 한 줄이 떴고 그 회차 로그는 남기지 못함. 이후 같은 명령 5회와 Node 20 1회는 깨끗 | 원인 미확인 — 시험이 끝난 뒤 지연된 갱신(recharts·쿼리 타이머)으로 추정만 가능. 커밋 전 검증에서 다시 뜨면 알려 주세요(남은 위험) |
| 리뷰 패널 1회차(`review/step-5/panel.md`, 판정 가능 — 막음 0 · 후속 34) 사람 결정(2026-11-15) | 고칠 범위 = 정확성 P01·P02·P03·P05·P07 + 시험 P04·P10~P15 + P06 경고 문구. 나머지(P08·P09·P16~P34)는 findings. 세금 상태 = «초안/확정» + 요청 상태(위 행 임시 구현 확정, v3 §9-2 갱신). 확정 재계산 = 확인 단계에 «확정이 초안으로 바뀝니다» 경고. 올해 재계산 = 안내 뒤 `force=true` 유지, 연도 판정은 서버와 같은 UTC(P05) |
| 리뷰 수정 회차 1 — 계획과 다르게 정한 것 | 1. P01: 날짜 칸에 `max` 만 걸면 브라우저가 «조회» 를 막고 기본 말풍선만 보여 우리 문구와 이원화돼 폼에 `noValidate` 를 줌(문구는 `periodError` 한 곳). 2. P07: 오류 문구는 한 번 «조회» 를 시도한 뒤에만 보임(시도 전 입력 중에는 안 뜸), 시도한 뒤에는 값이 틀어지면 바로 뜨고 바로잡으면 바로 사라짐. 3. P02: 진행 중 오류 줄(실패 결과)은 탭을 오가며 화면이 다시 만들어지면 사라짐(진행·연도만 유지, 요청 범위 밖). 4. P05: 연도 목록은 현지, force·안내 판정만 UTC(서버와 같은 연도). 5. P15: 계좌 전환 두 시험은 키 변이로 못 잡힘(위 변이 행), 대기만 신호 기반으로 교체 |
| 번들 크기: recharts 추가로 단일 청크 883kB(경고만) | 코드 분할은 이 step 범위 밖(성능 최적화). 필요하면 step-7 에서 |
| 개발 중 만든 임시 도구 | `ResizeObserver` 대역 파일은 만들었다가 불필요(jsdom 에는 없고 recharts 가 초기 크기로 그림)해 지움 |
