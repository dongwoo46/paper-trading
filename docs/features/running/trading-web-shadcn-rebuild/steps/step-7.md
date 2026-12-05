# Step 7 — 마무리 대조

> 구현 step 하나. state.md 로드맵의 7행에 대응합니다. 계획 블록(1~4)은 착수 전, 기록 블록(5~8)은 진행 중 순서대로 채웁니다.
> 막힘·변경은 §8 에 적고, 새 step 이 필요하면 state.md 변경 이력에 올립니다.

---

## 0. Metadata

| Field | Value |
|---|---|
| Step | 7 |
| Title | 마무리 대조 (v3 «API 대기» 대조, step-6 열린 막음 R3-C2, 사람 화면 확인) |
| Feature | trading-web-shadcn-rebuild |
| Based on | screen-spec-v3 §11; feature-spec RULE-13; review/step-6/rereview-3.md(R3-C1~C3); steps/step-6.md §8 21행 |
| Status | 착수. 사람 화면 확인은 사람 결정(2026-11-16, 백엔드 꺼짐)으로 다음 세션 |
| Owner | Maker |

---

**━━ Plan block (착수 전) ━━**

## 1. Goal and scope  (plan)

- R3-C2·R3-C3·R3-C1 고침(step-6 열린 막음, 브랜치 머지 전 닫음): 알림 영역 그림자 잘림, 스크롤 영역 포인터, 감싸개 단언 보강.
- v3 §11 «API 대기» 표 9행 대조: 행마다 뺀 영역이 실제로 렌더되지 않는지(RULE-13), 가짜·예시 데이터가 없는지 코드·시험 근거로 표에 적는다.
- 사람 화면 확인(실데이터·브라우저): 백엔드 셋(8080·8081·8082)이 떠 있어야 함. 이번 세션은 하지 않음(사람 결정 2026-11-16 «화면 확인은 나중에»). 그때 R3-C2·R3-C3 배치, step-6 화면 시각 확인을 함께 본다.
- 범위 밖: 후속 findings 원장 행(step-4·5·6 nit), 백엔드 수정, 시험 도구 상향.

---

## 2. Approach (how, in what order)  (plan)

1. R3 고침, 시험 먼저: 그림자 자리 = 스크롤 영역 안쪽 여백 + 같은 크기 음의 바깥 여백(알림 위치 유지). 포인터 = 스크롤 영역에서 켬(간격 위 휠·스크롤 막대 조작 가능, 대가로 알림 둘레 여백 띠가 뒤 화면 클릭을 막음 · 메인 세션 가정, 사람 미확인). R3-C1 은 알림 2개 이상으로 «직속 자식 하나» 단언.
2. v3 §11 대조: 행마다 렌더 시험·코드 검색 근거를 §6 표에 적는다. 렌더되는 행이 있으면 멈추고 보고.
3. 화면 확인(다음 세션): 개발 서버 + 백엔드, 화면 7개 + 알림 영역 넘침.

---

## 3. Dependencies  (plan)

- Previous step: step-6 (커밋 `edf7d25`·`c1f24d2`·`379f651`)
- Prerequisites: 화면 확인은 백엔드 셋 기동(사람)

---

## 4. Completion criteria  (plan)

- [ ] R3-C1~C3 고침, 시험 Red → Green, 재리뷰 판정 가능
- [ ] v3 §11 9행 대조 표(행마다 근거), 렌더되는 뺀 영역 0
- [ ] 사람 화면 확인(다음 세션)
- [ ] `npm run build`·`npx eslint .`·`npm test -- --run` 모두 0 종료(Node 26)

---

**━━ Record block (진행 중 순서대로) ━━**

## 5. Work log  (record)

### 5-1. R3-C1·C2·C3 고침 (2026-11-16, Maker, Node 26, 미커밋)

- 파일: `frontend/trading-web/src/features/execution-stream/toast-region.tsx`, `toast-region.test.tsx`.
- Red 증거(고치기 전 `toast-region.test.tsx`): 10건 중 4건 실패 — 최대 높이 클래스(새 값), 그림자 여백, 초점 스크롤 여유, 알림 있을 때 포인터. 빈 목록 포인터 시험과 R3-C1 시험은 지금 코드에서 이미 참인 지킴 시험이라 Red 가 아님(R3-C1 은 변이로 확인).
- Green: 같은 파일 10/10, `src/features/execution-stream/` 4파일 42/42, `npm run build` 0, `npx eslint .` 0.
- 변이 1(감싸개 `div` 를 조각으로 교체, 알림 3개): R3-C1 시험만 실패(`region.children` 길이 1 기대, 3 받음), 원복 뒤 md5 일치.
- 변이 2(포인터 분기 제거, 늘 auto): «0개면 포인터 없음» 시험만 실패, 원복 뒤 md5 일치.
- R3-C2 설계: shadow-lg 번짐은 좌우 12px·아래 22px·위 2px(`0 10px 15px -3px`, `0 4px 6px -4px`). 스크롤 영역에 `px-4 pt-1 pb-6` 안쪽 여백을 주고 위치를 `right-0 -bottom-2` 로 옮겨 알림의 화면 위치는 오른쪽·아래 1rem 그대로. 폭은 `w-[22rem]`(내용 20rem + 좌우 여백), 상한 `max-w-[100vw]`(= 이전 `100vw-2rem` + 여백 2rem), 높이 상한 `max-h-[calc(100dvh-0.5rem)]`(영역 위 끝이 위에서 1rem 아래에 머묾: 아래 끝 H+8 - 최대 높이 H-8 = 16px). 음의 오른쪽 여백 방식은 버렸다(고전 스크롤 막대가 화면 밖 8px 으로 밀려 조작 불가해짐) — `right-0` + 좌우 여백 방식은 막대가 화면 안.
- 같은 종류: 닫기 단추 초점 링(3px)은 알림 안쪽 여백 12px(`p-3`) 안이라 영역 경계에 닿지 않음(시험 행). 탭 이동으로 브라우저가 가장자리에 맞춰 스크롤하는 경우를 위해 `scroll-py-2` 추가(시험 행). 알림 자체는 초점을 받지 않고 영역 outline 은 자기 상자 밖이라 잘리지 않음(추론).
- R3-C3: 영역에서 포인터를 켬(알림이 있을 때만 `pointer-events-auto`, 0개면 `pointer-events-none`). 알림 쪽 `pointer-events-auto` 는 상속으로 중복이라 뺌. 0개일 때 «높이 0» 대신 포인터 없음으로 처리한 이유: aria-live 영역은 내용이 생기기 전에 DOM 에 있어야 낭독되므로 렌더를 없애지 않고, 안쪽 여백 28px 높이가 남지만 클릭은 통과.
- 기존 단언 변경: R2-C1 시험의 `max-h-[calc(100dvh-2rem)]` -> `max-h-[calc(100dvh-0.5rem)]`(약화 아님: 위쪽 1rem 불변식은 같고 위치 계산이 바뀜). R3-C1 시험은 알림 1개 -> 3개로 강화.
- 가정(사람 미확인): 위 여백/위치 계산은 CSS 명세 산술이며 jsdom 은 배치가 없어 모든 시험이 클래스·DOM 단언. 브라우저 확인은 step-7 화면 확인 때(스크롤 막대 위치, 가장자리 초점 링, 그림자 모양).
- 대가(R3-C3): 알림이 있는 동안 영역 사각형 전체(폭 22rem, 좌우 1rem·아래 1.5rem 띠와 알림 사이 간격 포함)가 뒤 화면 클릭을 막음. 이전에는 알림 카드만 막음. 오른쪽 화면 끝 1rem 띠도 막힘.
- 참고: 시험 파일 편집 한 번을 규정(Edit/Write 만 사용)과 달리 Bash(파이썬 치환)로 했음. 이후 편집·변이는 모두 Edit.

## 6. Verification  (record)

### 6-1. v3 §11 «API 대기» 대조 (2026-11-16, 메인 세션, HEAD `379f651`)

방법: `frontend/trading-web/src` 의 시험 밖 `.ts`·`.tsx` 에서 행마다 뺀 항목의 화면 문구·API 경로를 검색(`grep`), 걸린 줄을 하나씩 읽어 주석인지 렌더 문구인지 가름. 한계: 키워드 검색이라 다른 이름으로 만든 영역은 못 잡음, 실제 렌더 확인은 화면 확인(다음 세션) 몫.

| 화면 | 뺀 영역 | 결과 | 근거 |
|---|---|---|---|
| 공통 셸 | 알림 패널(종) | 없음 | `BellIcon`·«알림 목록» 0건 |
| 브로커 연동 | 토큰 상태·재발급·연결 확인·REST 채널·미설정 카드·토스 카드·호출 로그 | 없음 | 걸린 줄 모두 주석(`broker-page.tsx:9`, `broker-status-region.tsx:27`) 또는 오류 가림 코드(«토큰» = 숫자 토큰·가림 대상). 화면 문구 0 |
| 수집 현황 | Upbit 소스 카드·지연 시계열·Redis·PostgreSQL·버퍼·오류 로그 | 없음 | 걸린 줄은 주석(`collector-health-panel.tsx:9`). «호가 수신»(`kis-source-card.tsx:116`)은 ingest-health 줄이라 §11 행 아님 |
| 구독 관리 | KIS REST 관찰 목록 | 없음 | `rest/watchlist` 0건 |
| 홈 | 시장 지수·누적·오늘 손익·현금 비중·오늘 체결·최근 체결·알림 | 없음 | 주석만(`home-page.tsx:8`, `home-kpi-region.tsx:10`) |
| 계좌·포지션 | 초기 자본·실현·미실현 손익·누적 수익률(B), 비중·당일손익·합계 행(C), 매입금액·종목 실현 손익·52주(D), 대사 처리 상태·«확인함»·기록(E) | 없음 | B 카드는 예수금·홀드·가용만(`account-summary-region.tsx:28-32`, 서버 값). 포지션 표 «미실현 손익» 열은 C 의 뺀 항목이 아님. «지연»(`positions-table.tsx:36`)은 가격 상태 이름. D 는 주석(`position-detail.tsx:12`) |
| 주문 | 헤더 보조·10단계 호가·체결 틱·예상 금액·수수료·거래세·홀드될 금액·호가단위·빠른 비율·메모·정정·리스크 경고 | 없음 | 주석만(`order-page.tsx:15`, `order-fields.tsx:123`, `order-form.tsx:87`, `order-draft.ts:57`, `cancel-order-dialog.tsx:25`) |
| 거래 내역 | KPI·사유·합계 행·메모 열·상태 이력·체결 이력 탭·종목별 손익 탭 | 없음 | 주석만(`history-page.tsx:6`, `order-history-csv.ts:7`). «수수료» 열은 주문 이력 서버 값이라 §11 행 아님 |
| 포트폴리오·성과 | 투자금액·총 손익·기간 수익률·섹터·기여도·위험 지표·KOSPI 비교선 | 없음 | 주석만(`performance-page.tsx:32`, `portfolio-summary-region.tsx:10`). KOSPI 는 «데이터가 없어 포트폴리오 선만 표시» 경고 줄(`equity-chart-region.tsx:27`)뿐, 가짜 선 없음 |

가짜·예시 데이터(RULE-13): 시험 밖에서 `mock|sample|예시|dummy|faker` 0건(`test/render-app.tsx` 하나는 시험 전용 폴더).

### 6-2. R3 고침 뒤 전체 확인 (2026-11-16, 메인 세션, Node 26)

`npm run build` 0 · `npx eslint .` 0 · `npm test -- --run` 80개 파일 1226 통과·1 실패. 실패는 `positions.test.tsx` 접근성 시험 1건의 5초 시간 초과(부하 약 50, 이번 변경과 무관, 같은 세션 앞선 전체 실행에서도 같은 꼴), 그 파일 단독 재실행 15/15 통과. 후속으로 findings 기록.

## 7. Review  (record)

- 재리뷰 4회차 `review/step-6/rereview-4.md`(사람 «한 회차 더»): R3-C2 고침, R3-C1·R3-C3 고침(참고). 판정 «가능 — 막음 0 · 미해결 0 · 후속 2»(`review-verdict.js`). 후속 nit R4-C1(`-bottom-2` 로 스크롤 막대 아래 8px 이 화면 밖, `bottom-0 pb-4 max-h-[calc(100dvh-1rem)]` 제안), R4-C2(알림이 있는 동안 여백 띠·간격이 뒤 화면 클릭을 막음, 받아들일지는 브라우저 확인 때 사람). 리뷰어는 브라우저가 실행되지 않아(SEGV·abort) 클래스·CSS 명세로 판단.

## 8. Blockers·changes  (record)

| 항목 | 내용 |
|---|---|
| 1. 화면 확인 미룸(2026-11-16, 팝업) | 백엔드 셋이 꺼져 있어 사람 결정 «화면 확인은 나중에». 이번 세션은 R3 고침과 §11 대조만 |
| 2. 리뷰·QA 게이트(2026-11-16, 팝업) | 사람 결정 «안 함, R3 고침 뒤 재리뷰», 화면 확인 미룸 사유 기록(`~/.devkit/screen-check-skips.jsonl`) |
| 3. 재리뷰 상한(2026-11-16, 팝업) | 사람 결정 «한 회차 더» → 4회차 판정 가능, step-6 열린 막음 0 |
