# 코드 리뷰 결과 — trading-web-shadcn-rebuild step-5 조회 화면 (1회차)

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| 리뷰 대상 | worktree `.worktrees/trading-web-shadcn-rebuild` 미커밋 변경분(기준 HEAD `ac212c8`) 중 `frontend/trading-web/src/**`·`package.json`·`package-lock.json` (`frontend/trading-web/CLAUDE.md`·docs 제외) |
| 기준 | `rule-pointer --list` 목록 그대로: ui-common(FE·EC1·AE24) · time(DT) · failure-handling(FH, diffChecks 4행) · common(CS·DD·AE18·AE21) · tests(TT) · nextjs(NX, 이 앱은 Vite라 걸리는 조항 없음) · always:dev-team. 레포 `frontend/trading-web/CLAUDE.md` RULE-03·04·07·13, D7 |
| 프로필 | consumer (`--list` 의 `profile` 행) |
| 리뷰어 | code-reviewer (구현자와 다른 컨텍스트) |
| 날짜 | 2026-11-15 |

## 1. 요약

| 항목 | 값 |
|---|---|
| 리뷰한 렌즈 | 정확성 · 표준 · 유지보수성 · 성능 · 회귀 시험 · 의도 |
| 수정 지킴 확인 | 확인 불가(사본에 `frontend/trading-web/node_modules` 가 없어 vitest 실행이 패키지를 네트워크로 받으려다 ENOTFOUND, 통과로 치지 않음). 전체 시험 재실행 금지 지시로 더 돌리지 않음. 작성자 §6 Red 기록은 참고만 함 |
| 뮤테이션 | 확인 불가(뮤테이션): 미커밋 변경이라 실제 checkout 에서는 `mutation-run --base HEAD` 대상 0개. 사본에 임시 커밋 뒤 대상 10개를 잡았지만 stryker 엔진 오류(exit 2, 보고서 없음) |
| 발견 | 10개 (막음 0 · should-fix 5 · nit 5) |
| 머지 판정 | (오케스트레이터가 `review-verdict` 로 기록 — 손으로 쓰지 않음) |
| 한 줄 | 금액 산술·float 변환·멱등 경계는 깨끗함. 세금 탭을 오가면 «재계산 중» 잠금이 풀려 POST 가 두 번 나갈 수 있고(§4 «실행 중 비활성» 어긋남), 기간 오류 문구가 고친 뒤에도 남으며(FE41), 5자리 연도 입력이면 «조회» 가 조용히 무반응 |

## 1-1. consumer 프로필

- 1. 규칙 준수 — 대조 조항: FE1·FE3·FE5·FE13·FE14·FE15·FE30·FE31·FE41·EC1·AE24·DT1·DT8·FH1~FH6(diffChecks 4행)·CS(실패 삼킴·이름·40줄·주석)·TT1·TT49, 레포 RULE-03(소스 검사: `Number(` 는 `chart-coordinate.ts`, `parseSafeInteger` 는 `safe-integer.ts` 만 — 지킴)·RULE-07(세금 재계산 확인 — 지킴)·RULE-13·D7(층 방향 — 지킴). 어긴 것: C-01(FE41) · C-07(FE31) · C-08(FE1). FH1 diffCheck: 세금 재계산 POST 는 돈·주문을 만들지 않고 (계좌,연도) 자연 키 덮어쓰기라 해당 없음(작성자 판단에 동의, 백엔드 `TaxSummaryCommandService` 는 안 열었음 — 작성자 §8 근거). 주석은 명사형 한 줄 지킴.
- 2. 사이드 이펙트 — `AssetOverviewRegion` 을 `useDailyBalances`/`useLatestBalance` 로 옮긴 것은 키·조회 구간·`useMemo` 의존성이 같아 동작 보존(diff 직접 대조). `ORDER_STATUSES` export 추가는 호출부 영향 없음. `orderHistory`·`orderExecutions` 키가 `["orders", id]` 접두라 기존 체결 SSE·주문 성공·취소 무효화에 함께 걸림 — C-05. 탭 언마운트·계좌 게이트 key 재마운트가 세금 상태에 주는 영향 — C-02 · C-06. recharts 추가로 `react-is` 17.0.2 가 dev 전용에서 운영 의존으로 올라옴 — C-09.
- 3. 버그·장애 위험 — 입력 검증(C-03), 내려받기 브라우저 차이(C-04), 재계산 POST 제한 시간 없음(C-10). 차트: `isEmpty` 가 children 보다 먼저라 빈 배열에서 `describeSeries` 가 터지지 않음(`data-region.tsx:64`). 세금 404 는 `code` 로 가름(AE24 지킴).

## 2. 발견

| ID | file:line | 렌즈 | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | confidence | 구조 고침 | 재현 |
|---|---|---|---|---|---|---|---|---|---|---|
| C-01 | frontend/trading-web/src/features/order-history/use-history-filter-state.ts:18 | 표준 | FE41 | 기간 오류(`error`)를 «조회»(`submit` 30-34행)·«초기화» 때만 바꿈. 시작일>종료일로 «조회» → 오류 줄 → 날짜를 바로잡아도 다음 «조회» 전까지 «시작일이 종료일보다 늦을 수 없습니다» 가 그대로 남음. FE41 «값이 유효해지면 바로 사라진다» 위반 | should-fix | 이 변경 | 아니오 | 높음 | `error` 를 상태로 두지 말고 «제출 시도 여부» 만 상태로 두고 `periodError(draft)` 를 렌더 중 계산(FE15 파생 상태) | — |
| C-02 | frontend/trading-web/src/pages/performance/performance-page.tsx:24 | 정확성 | label:required-state-not-designed | Base UI `Tabs.Panel` 은 `keepMounted=false` 기본(`node_modules/@base-ui/react/tabs/panel/TabsPanel.js:37`)이라 탭을 옮기면 `TaxSummaryContent` 가 언마운트됨. 재계산 POST 진행 중 «포트폴리오» → «세금 요약» 으로 돌아오면 새 인스턴스의 `isPending`=false·`isSending` ref=false(`use-tax-summary.ts:18,30`)라 버튼이 «세금 재계산» 으로 다시 켜지고 두 번째 POST 가 나감(서버 409 `TAX_SUMMARY_ALREADY_RUNNING` 이나 실행 기록 중복). 고른 연도도 올해로 돌아감. step-5 §4 «실행 중 비활성» 이 이 경로에서 어긋남 | should-fix | 이 변경 | 아니오 | 중간 | `useMutation` 에 `mutationKey: ["tax-recalc", accountId]` 를 주고 진행 여부를 `useIsMutating` 으로 파생(컴포넌트 수명과 무관), 연도 상태는 Tabs 위로 올리거나 세금 패널만 `keepMounted` | — |
| C-03 | frontend/trading-web/src/features/order-history/order-history-filter.ts:27 | 정확성 | label:missing-input-validation | `new Date(...T00:00:00.000).toISOString()` 은 연도가 4자리가 아니면 Invalid Date → RangeError. Chrome `type="date"` 는 연도 6자리(최대 275760)까지 입력되고 `value` 도 «20261-11-01» 같은 유효 날짜 문자열이라 `periodError` 를 통과함(종료일만 5자리면 문자열 비교도 통과). «조회» 때 `apply`(use-history-filter-state.ts:26)의 `toOrderListFilter(next)` 에서 던져 `setApplied` 가 안 불리고 화면에 아무 문구 없이 무반응(콘솔 오류만) | should-fix | 이 변경 | 아니오 | 중간 | 날짜 입력에 `max="9999-12-31"` 를 주고, `periodError` 가 «YYYY-MM-DD» 꼴·유효 날짜가 아니면 안내 문구를 냄 | `node -e 'new Date("20261-11-01T00:00:00.000").toISOString()'` → RangeError: Invalid time value |
| C-04 | frontend/trading-web/src/shared/lib/csv.ts:38 | 정확성 | label:runtime-parity-gap | `link.click()` 직후 같은 tick 에 `URL.revokeObjectURL(url)`. 내려받기 시작이 비동기인 브라우저(Safari 일부 판)에서 blob URL 이 먼저 해제돼 내려받기가 실패할 수 있음. jsdom 시험은 호출 여부만 봄 | should-fix | 이 변경 | 아니오 | 낮음 | 해제를 `setTimeout` 으로 미룸 | — |
| C-05 | frontend/trading-web/src/shared/api/query-keys.ts:12 | 성능 | label:redundant-work-per-item | `orderHistory`·`orderExecutions` 가 `["orders", id]` 접두라 체결 SSE 한 건마다(`execution-stream-provider.tsx:44`) 서버 페이징 없는 전체 주문 목록과 펼친 행마다 체결 목록을 다시 받음. `invalidateQueries` 기본 `cancelRefetch: true` 라 체결이 몰리는 동안 진행 중인 전체 목록 GET 이 계속 취소·재시작됨 | should-fix | 이 변경 | 아니오 | 낮음 | 거래 내역 키는 체결 무효화 대상에서 빼고(별도 접두) «조회»/«다시 시도» 로만 갱신하거나, 무효화를 묶음(throttle) 처리 | — |
| C-06 | frontend/trading-web/src/pages/performance/performance-page.tsx:16 | 정확성 | label:required-state-not-designed | `Tabs` 가 `SelectedAccountGate` 안(`selected-account-gate.tsx:17` 의 `Fragment key={selectedAccount.id}`)에 있어 계좌를 바꾸면 Tabs 가 다시 마운트돼 «세금 요약» 을 보던 사용자가 «포트폴리오» 탭으로 튕김 | nit | 이 변경 | 아니오 | 높음 | 탭 값(`value`)을 게이트 밖 상태로 두고 제어 탭으로 | — |
| C-07 | frontend/trading-web/src/features/order-history/order-history-region.tsx:51 | 표준 | FE31 | 측정 근거 없이 `useMemo` 추가(이 줄과 `equity-chart-region.tsx:13`). FE31 «프로파일러·측정 수치 없이 memo·useMemo·useCallback 추가는 위반» | nit | 이 변경 | 아니오 | 중간 | 렌더 중 바로 계산(측정해 필요하면 그때 근거와 함께) | — |
| C-08 | frontend/trading-web/src/features/home-summary/connection-summary-region.tsx:25 | 유지보수성 | FE1 | `kisWsHealth`·`subscriptionStatus` 쿼리 정의(키+queryFn)를 `features/connection-status/use-connection-status.ts:30-39` 에서 복사. 같은 키를 공유하는데 옵션(폴링 간격 등)을 한쪽만 바꾸면 갈라짐 | nit | 이 변경 | 아니오 | 중간 | 두 쿼리를 공용 훅으로 뽑아 셸과 홈이 같이 씀 | — |
| C-09 | frontend/trading-web/package-lock.json:5866 | 정확성 | label:runtime-parity-gap | recharts 3.10.1 의 peer `react-is` 가 dev 전용이던 17.0.2 로 풀려 운영 의존이 됨(React 19.3.1). recharts `es6/util/ReactUtils.js:3,41` 의 `isFragment` 는 react-is 17 로는 React 19 요소를 Fragment 로 못 알아봄. 지금 쓰는 `Line` 경로는 이 함수를 안 써 영향 없음 — `Bar`/`Pie` 의 `<Cell>` 을 Fragment 로 감싸는 순간 드러나는 잠재 위험 | nit | 이 변경 | 아니오 | 중간 | `react-is` 를 React 와 같은 19.x 로 정확 고정해 명시 의존으로 추가 | — |
| C-10 | frontend/trading-web/src/shared/api/tax-summary.ts:76 | 정확성 | label:required-state-not-designed | 재계산 POST 에 제한 시간(`timeoutMs`)이 없음(`http.ts:59` 기본 없음). 서버 동기 집계가 멈추면 «재계산 중…»·연도 잠금이 브라우저 기본 시간까지 안 풀림. 주문 POST 는 10초 상한을 둠 | nit | 이 변경 | 아니오 | 낮음 | 상한 값(가정·되돌리기 쉬움)을 한 곳에 두고 `timeoutMs` 전달, 시간 초과는 오류 줄 + «다시 시도» | — |

## 3. 명세(step-5 §4) 관련 메모 (정합 전수 아님)

- §4 «세금: 실행 중 비활성» — C-02 경로(탭 왕복)에서 깨짐.
- §4 «홈 C: 상태 줄 클릭 시 브로커·수집 화면 이동» — 실제로는 묶음 제목만 링크이고 상태 글자 줄(`<li>`)은 클릭 대상이 아님(`connection-summary-region.tsx:53-63`). 명백한 위반으로 보진 않지만 문구와 다르면 사람 확인 필요.
- v3 §4 C «수집 소스별 연결·지연» 의 «지연» 은 응답(`SubscriptionStatus`)에 없어 안 보임 — RULE-13 대로 뺀 것으로 보이나 §8 에 기록 없음.

## 4. 반증해 뺀 후보

- 빈 일별 잔고 + 갱신 실패 때 `describeSeries([])` 충돌: `RegionBody` 가 `isEmpty` 면 children 대신 빈 문구를 그려 안 터짐.
- 계좌 전환 중 세금 재계산 결과가 다른 계좌에 섞임: 게이트가 계좌 id 로 재마운트하고 `onSuccess` 는 mutation 이 만들어질 때의 accountId 를 씀.
- `URLSearchParams.size` 미지원 브라우저: 끝에 `?` 만 붙어 무해.
- 금액 산술·float 변환: 새 코드에 합계·차이 계산 없음, `pageOf` 의 나눗셈은 건수.
