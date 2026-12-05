# step-5 리뷰 패널 (변경분 합동 + 시험 품질 렌즈, 2026-11-15)

> 대상: worktree `feature/trading-web-shadcn-rebuild` 기준 `ac212c8` 의 미커밋 step-5 변경분(거래 내역·포트폴리오·성과·홈). 작성자 시험 증거: [test-evidence.md](./test-evidence.md).
> 자리: 코드(code-reviewer, [code-review.md](./code-review.md)) · QA(tester, [qa.md](./qa.md)) · 시험 품질 렌즈(domain-expert, [test-quality.md](./test-quality.md)).
> 빠진 자리: 명세 정합(spec-reviewer) — 브랜치 리뷰어 상한(3회)에 걸림, 사람이 «한 회차 더» 1개를 코드 리뷰어로 씀(2026-11-15). 코드 리뷰어가 step-5 §4 와 명백한 어긋남만 함께 봄.
> 건수: 코드 10 · QA 11 · 시험 품질 17 = 합치기 전 38 → 합친 뒤 34(같은 자리·같은 내용 4쌍: P01·P02·P03·P04). 등급이 다른 쌍은 높은 쪽을 등급 열에, 다른 쪽 등급은 내용 열에 적음.
> 경로 기준 `frontend/trading-web/src/`.

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 원 ID | 근거 조항 |
|---|---|---|---|---|---|---|---|---|
| P01 | features/order-history/order-history-filter.ts:27 | 기간 칸 5자리 연도면 `toISOString()` RangeError, «조회»가 요청·안내 없이 무반응(두 자리 모두 직접 재현) | should-fix | 이 변경 | 코드+QA | 아니오 | C-03 · Q1 | label:missing-input-validation |
| P02 | pages/performance/performance-page.tsx:24 | 탭 패널이 숨겨지면 언마운트되어 재계산 중 탭 왕복 시 버튼이 다시 켜져 두 번째 POST, 연도도 올해로 돌아감(§4 «실행 중 비활성» 어긋남). QA 는 서버 409 로 막혀 nit | should-fix | 이 변경 | 코드+QA | 아니오 | C-02 · Q10 | label:required-state-not-designed |
| P03 | shared/api/combine-queries.ts:28 | 요청 여럿 영역에서 둘 이상 실패하면 «마지막 갱신» 이 가장 오래된 실패가 아닌 첫 실패 시각(QA 직접 재현). 시험은 실패 하나만 봄(시험 품질 nit) | should-fix | 이 변경 | QA+시험 | 아니오 | Q4 · 시험-09 | label:stale-indicator |
| P04 | features/order-history/order-history-filter.test.ts:36 | 기간·날짜 시험이 실행 기계 시간대에 기대어 UTC 에서도 통과, KST 고정이 깨져도 못 잡음(QA nit) | should-fix | 이 변경 | 시험+QA | 아니오 | 시험-01 · Q6 | TQ7 |
| P05 | shared/api/tax-summary.ts:47 | 새해 KST 0~9시 지난해 재계산은 서버가 UTC 연도로 판정해 400. force 판정을 `getUTCFullYear()` 로 맞추면 해소 | should-fix | 이 변경 | QA | 아니오 | Q2 | label:timezone-mismatch |
| P06 | features/tax-summary/recalculate-dialog.tsx:29 | 확정(FINAL) 요약을 재계산하면 서버가 초안(DRAFT)으로 되돌리는데 대화상자가 알리지 않음(사람 판단 필요) | should-fix | 이 변경 | QA | 아니오 | Q3 | label:required-state-not-designed |
| P07 | features/order-history/use-history-filter-state.ts:18 | 기간 오류 문구가 «조회» 때만 갱신되어 날짜를 고쳐도 남음 | should-fix | 이 변경 | 코드 | 아니오 | C-01 | FE41 |
| P08 | shared/lib/csv.ts:38 | `click()` 직후 같은 tick 에 blob URL 해제, 일부 Safari 에서 내려받기 실패 가능 | should-fix | 이 변경 | 코드 | 아니오 | C-04 | label:runtime-parity-gap |
| P09 | shared/api/query-keys.ts:12 | 거래 내역 키가 `orders` 접두라 체결 SSE 마다 페이징 없는 전체 주문 목록·펼친 체결을 다시 받음 | should-fix | 이 변경 | 코드 | 아니오 | C-05 | label:redundant-work-per-item |
| P10 | pages/history/history-page.test.tsx:197 | «값만 바꾸면 요청 없음»을 50ms 고정 대기로 판정, «조회를 눌러야 나감» 단언 없음 | should-fix | 이 변경 | 시험 | 아니오 | 시험-02 | TQ7 |
| P11 | pages/performance/performance-page.test.tsx:174 | 자산 추이 로딩 단언 없음(홈도 없음), 로딩 중 빈 상태 문구 회귀를 못 잡음 | should-fix | 이 변경 | 시험 | 아니오 | 시험-03 | TQ8 |
| P12 | pages/performance/performance-page.test.tsx:351 | 세금 요약 영역 로딩 상태 시험 없음 | should-fix | 이 변경 | 시험 | 아니오 | 시험-04 | TQ8 |
| P13 | features/equity-chart/equity-series.test.ts:73 | 최저·최고 10진 비교 시험에 자릿수 넘는 값이 없어 사전순 비교로 바꿔도 통과 | should-fix | 이 변경 | 시험 | 아니오 | 시험-05 | TQ4 |
| P14 | pages/performance/performance-page.test.tsx:200 | «오늘까지 1년» 을 날짜 꼴·연도 차이로만 봄, 화면이 오늘을 넘기는지 증명 못 함 | should-fix | 이 변경 | 시험 | 아니오 | 시험-06 | TQ4 |
| P15 | pages/performance/performance-page.test.tsx:228 | «늦은 옛 응답이 덮지 않음»을 50ms 고정 대기로 판정, act 경고 가능 | should-fix | 이 변경 | 시험 | 아니오 | 시험-07 | TQ7 |
| P16 | pages/performance/performance-page.tsx:16 | 계좌를 바꾸면 «세금 요약» 탭에서 «포트폴리오» 로 튕김 | nit | 이 변경 | 코드 | 아니오 | C-06 | label:required-state-not-designed |
| P17 | features/order-history/order-history-region.tsx:51 | 측정 근거 없는 `useMemo`(equity-chart-region.tsx:13 도) | nit | 이 변경 | 코드 | 아니오 | C-07 | FE31 |
| P18 | features/home-summary/connection-summary-region.tsx:25 | 셸 `use-connection-status.ts:30-39` 쿼리 정의 복사 | nit | 이 변경 | 코드 | 아니오 | C-08 | FE1 |
| P19 | package-lock.json:5866 | recharts 의 `react-is` 가 17.0.2 로 풀림(React 19), 지금 쓰는 `Line` 은 영향 없음 | nit | 이 변경 | 코드 | 아니오 | C-09 | label:runtime-parity-gap |
| P20 | shared/api/tax-summary.ts:76 | 재계산 POST 제한 시간 없음 | nit | 이 변경 | 코드 | 아니오 | C-10 | label:required-state-not-designed |
| P21 | features/home-summary/connection-summary-region.tsx:47 | 독립 두 출처를 한 영역으로 묶어 하나만 실패해도 둘 다 가려짐 | nit | 이 변경 | QA | 아니오 | Q5 | label:partial-failure |
| P22 | features/order-history/order-history-filter.ts:28 | 종료일 `.999` 라 그날 마지막 1ms 미만 주문 누락, 서버 계약 `<=` 라 프런트만으로 못 고침 | nit | 이 변경 | QA | 아니오 | Q7 | label:boundary |
| P23 | features/order-history/order-history-csv.ts:27 | 엑셀로 열면 종목코드 앞자리 0 소실(원문 계약 AS-08 은 지킴) | nit | 이 변경 | QA | 아니오 | Q8 | label:csv-excel |
| P24 | features/order-history/use-history-filter-state.ts:25 | «조회»·«초기화» 때 1쪽 복귀 시험 없음(추정) | nit | 이 변경 | QA | 아니오 | Q9 | label:test-quality |
| P25 | features/equity-chart/equity-series.ts:37 | 좌표가 같으면 축 라벨 하나만 남음(16자리 초과에서만) | nit | 이 변경 | QA | 아니오 | Q11 | label:chart-label |
| P26 | shared/lib/csv.test.ts:55 | 수식 방어 단언이 느슨함 | nit | 이 변경 | 시험 | 아니오 | 시험-08 | TQ4 |
| P27 | shared/api/orders.test.ts:227 | «최신이 위» 입력이 늘 오름차순 | nit | 이 변경 | 시험 | 아니오 | 시험-10 | TQ4 |
| P28 | pages/history/history-page.test.tsx:568 | EDGE-09 를 클래스 포함으로만 확인, 실제 증명은 브라우저 몫 | nit | 이 변경 | 시험 | 아니오 | 시험-11 | TQ1 |
| P29 | features/equity-chart/equity-chart.test.tsx:23 | 축 눈금을 recharts 내부 클래스로 꺼냄 | nit | 이 변경 | 시험 | 아니오 | 시험-12 | TQ1 |
| P30 | shared/lib/csv.test.ts:81 | `URL` 스텁이 되돌려지지 않음 | nit | 이 변경 | 시험 | 아니오 | 시험-13 | TQ6 |
| P31 | pages/history/history-page.test.tsx:420 | «불러오는 중 표시만»의 «만» 단언 없음 | nit | 이 변경 | 시험 | 아니오 | 시험-14 | TQ8 |
| P32 | shared/api/query-keys.test.ts:78 | 키 겹침 가드 목록 수동, `tax-summary`·`symbols` 빠짐 | nit | 이 변경 | 시험 | 아니오 | 시험-15 | label:test-quality |
| P33 | pages/home/home-page.test.tsx:248 | axe 4개 15초 제한이 측정 없이 적용 | nit | 이 변경 | 시험 | 아니오 | 시험-16 | label:test-quality |
| P34 | pages/history/history-page.test.tsx:71 | 페이지 시험 3개 도우미 복사 | nit | 이 변경 | 시험 | 아니오 | 시험-17 | TQ11 |

충돌(같은 자리 상반 판정): 없음. 등급 차이만 P02·P03·P04(위 표에 둘 다 기록).

코드 리뷰어 참고(표 밖): §4 «홈 C: 상태 줄 클릭 시 이동»은 묶음 제목만 링크라 문구와 다름(사람 확인), v3 §4 C 의 «지연»은 응답에 값이 없어 빠졌는데 §8 기록 없음. 수정 지킴·뮤테이션 확인은 못 함.
