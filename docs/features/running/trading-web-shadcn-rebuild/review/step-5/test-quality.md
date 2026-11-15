# step-5 시험 품질 렌즈 (domain-expert, 2026-11-15)

> 리뷰 패널 특별 렌즈. 체크리스트 = devkit `skills/quality-audit/lenses/frontend/test-quality.md`. 셸 없음이라 eslint·coverage·act 경고 수는 미실행(ran:false), 대상 파일 전부 읽기 + Grep. 메인 세션이 응답 본문을 옮겨 적음(에이전트에 쓰기 도구 없음).
> 판정: blocker 0 · should-fix 7 · nit 10. Grep 결과: `vi.mock` 0, `.only`/`.skip`/`xit`/`todo` 0, 스냅숏 0, testId 0, 고정 대기 `setTimeout` 4, `new Date()` 1.

| ID | file:line | 무엇이 약한가 | 등급 | 회귀 | 확신 | 근거 조항 |
|---|---|---|---|---|---|---|
| 시험-01 | src/features/order-history/order-history-filter.test.ts:36 | 현지 0시·끝, 현지 시각, 오늘 날짜 시험이 실행 기계 시간대에 기댐. 시간대 고정이 vite test·npm 스크립트·CI 어디에도 없어 CI(UTC)에서는 날짜만 쓴 `new Date("2026-11-01")` 회귀가 통과. 같은 꼴: history-page.test.tsx:26·190, performance-page.test.tsx:297, daily-balances.test.ts:114 | should-fix | n | 높음 | TQ7 · label:test-quality |
| 시험-02 | src/pages/history/history-page.test.tsx:197 | «값만 바꾸면 요청하지 않음»을 50ms 고정 대기로 판정, 50ms 넘는 debounce 자동 조회도 통과. «조회를 눌러야 나감» 단언 없음 | should-fix | n | 높음 | TQ7 · TQ4 |
| 시험-03 | src/pages/performance/performance-page.test.tsx:174 | 이름은 «로딩·에러를 영역 본문 자리에»인데 로딩·본문 자리 단언 없음. 자산 추이 로딩은 홈(home-page.test.tsx:219)에도 없음. 받는 동안 `points=[]` 라 빈 상태 문구를 먼저 띄우는 회귀를 못 잡음 | should-fix | n | 높음 | TQ8 · TQ4 |
| 시험-04 | src/pages/performance/performance-page.test.tsx:351 | 세금 요약 로딩 단언 없음, 세금 영역 로딩 상태 시험이 하나도 없음 | should-fix | n | 높음 | TQ8 · TQ4 |
| 시험-05 | src/features/equity-chart/equity-series.test.ts:73 | «최저·최고를 10진 비교»인데 자릿수가 넘어가는 값(9999999.5·10000000)이 없어 사전순 `<` 로 바꿔도 통과. 천만 원 넘는 날 Y축 라벨 뒤집힘 회귀를 못 막음(같은 꼴 :48, equity-chart.test.tsx:47) | should-fix | n | 높음 | TQ4 |
| 시험-06 | src/pages/performance/performance-page.test.tsx:200 | «조회 구간은 오늘까지 1년»을 날짜 꼴·연도 차이 1로만 봄. 화면이 오늘을 넘기는지 증명 못 함, `THIS_YEAR` 도 진짜 시계(:34) | should-fix | n | 높음 | TQ4 · TQ7 |
| 시험-07 | src/pages/performance/performance-page.test.tsx:228 | «늦은 옛 응답이 덮지 않음»을 50ms 고정 대기 뒤 부재로 판정, act 밖 대기라 경고 가능. 같은 꼴 :333, history-page.test.tsx:591. `eventually(() => isFetching()==0)` 뒤 단언 권장 | should-fix | n | 중 | TQ7 · TQ3 |
| 시험-08 | src/shared/lib/csv.test.ts:55 | 수식 방어 단언이 느슨함(따옴표 바깥 작은따옴표도 통과), 기대 출력 전체 `toBe` 권장 | nit | n | 높음 | TQ4 |
| 시험-09 | src/shared/api/combine-queries.test.ts:36 | staleSince 시험 데이터로 «실패 쿼리 시각»과 «가장 오래된 시각»을 못 가름, 실패 둘인 경우 없음 | nit | n | 높음 | TQ4 |
| 시험-10 | src/shared/api/orders.test.ts:227 | «최신이 위» 입력이 늘 오름차순이라 `reverse()` 로 바꿔도 통과(같은 꼴 history-page.test.tsx:284) | nit | n | 높음 | TQ4 |
| 시험-11 | src/pages/history/history-page.test.tsx:568 | EDGE-09 를 클래스 포함 여부로만 확인, jsdom 은 레이아웃이 없어 실제 증명은 브라우저 몫으로 기록 필요 | nit | n | 높음 | TQ1 · TQ4 |
| 시험-12 | src/features/equity-chart/equity-chart.test.tsx:23 | 축 눈금을 recharts 내부 클래스로 꺼냄, 도우미 한 곳으로 모으길 권장 | nit | n | 중 | TQ1 |
| 시험-13 | src/shared/lib/csv.test.ts:81 | `vi.stubGlobal("URL", Object.assign(URL, …))` 가 진짜 URL 을 고쳐 써서 되돌려지지 않음(같은 꼴 history-page.test.tsx:441) | nit | n | 높음 | TQ6 |
| 시험-14 | src/pages/history/history-page.test.tsx:420 | «불러오는 중 표시만»의 «만»을 단언 안 함 | nit | n | 높음 | TQ8 |
| 시험-15 | src/shared/api/query-keys.test.ts:78 | 키 겹침 가드 목록을 손으로 적어 `tax-summary`·`symbols` 빠짐, `Object.values(queryKeys)` 권장 | nit | n | 높음 | label:test-quality |
| 시험-16 | src/pages/home/home-page.test.tsx:248 | axe 4개 15초 제한이 측정 없이 미리 적용(performance-page.test.tsx:235·520, history-page.test.tsx:614) | nit | n | 높음 | label:test-quality |
| 시험-17 | src/pages/history/history-page.test.tsx:71 | 페이지 시험 3개가 도우미를 복사(`stubDownload` 는 시험-13 결함까지 복사), `src/test/` 로 이동 권장 | nit | n | 높음 | TQ11 |

경로 기준: `frontend/trading-web/`. 내부 모킹(TQ5)·스냅숏(TQ2)·await 누락(TQ3)·`.only`(TQ6) 없음. 45건 페이지 시험의 15초는 측정 근거 있어 정당.
