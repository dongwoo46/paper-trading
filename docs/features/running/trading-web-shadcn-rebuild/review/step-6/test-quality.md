# step-6 시험 품질 렌즈 (domain-expert, 2026-11-16)

> 대상: HEAD `347043e` 대비 step-6 시험 14개 + `src/test/fixtures/backend-responses.ts`. 점검표 = devkit `skills/quality-audit/lenses/frontend/test-quality.md`. 시험 재실행 없음(작성자 증거 76개 파일 1130 통과 인정). 쓰기 도구가 없는 렌즈라 메인 세션이 답변 본문을 옮겨 저장함.
> 결과: blocker 0 · should-fix 7 · nit 5. 경로 기준 `frontend/trading-web/src/`.

## should-fix

| # | file:line | 무엇을 증명 못 하나 | 확신 | 근거 조항 |
|---|---|---|---|---|
| 1 | pages/collector/subscription-manager.test.tsx:50,184 · pages/collector/collector-health.test.tsx:41-46 | fixture 가 paper 한 모드뿐이거나 paper 를 앞에 둬, 서버 순서(`live`,`paper` — SubscriptionStatusService.kt:36, application.yaml:47-49)에서 기본 모드가 live 가 되는 경로·모드 선택 칸·전환 뒤 요청 본문·`resolveMode` 세 갈래를 안 지남 | 높음 | TQ8 · label:test-checks-own-expectation |
| 2 | collector-health.test.tsx(WS 연결 줄 :114-128 정상만, 슬롯·라우팅 로딩·빈 없음) · broker-page.test.tsx:209-242(연결 계좌 로딩 없음) · subscription-manager.test.tsx:269-276(구독 중 목록 로딩 없음), :161-176(KIS 요약 정상만) | 구현에 있는 빈 분기(kis-source-card.tsx:44-45,62-63,97-98 · subscription-summary.tsx:35-36 · catalog-region.tsx:95-96)를 안 봄, step-6 §6 «영역마다 4상태» 주장과 어긋남 | 높음 | TQ8 · label:done-claimed-without-evidence |
| 3 | collector-health.test.tsx:296-307, :256 | «받아 둔 값이 생기면 보인다» 가 `마지막 갱신 -` 만 확인, 정규식도 `-` 와 맞음. 늘 «-» 여도 통과 | 높음 | TQ4 · label:done-claimed-without-evidence |
| 4 | shared/api/daily-collect.test.ts:53-62 | 구현 상수만큼 시간을 돌려 300000 값·기한 전 대기 미고정, 30초·300ms 로 바뀌어도 통과 | 높음 | TQ4 · label:test-checks-own-expectation |
| 5 | shared/api/subscription-sources.test.ts:122-128 | `items` 정상·`totalCatalogCount` 만 빠진 응답 거부를 따로 검증 안 함 | 높음 | TQ4 · label:done-claimed-without-evidence |
| 6 | pages/collector/subscription-manager.test.tsx:692-697 · pages/broker/broker-page.test.tsx:93-101 | «관측치 보기» 부재를 KIS 화면에서만, «미설정» 부재를 연결 상태에서만 확인 | 높음(브로커 중간) | label:gate-skipped-on-some-path |
| 7 | pages/broker/broker-page.test.tsx:117-123 | 계좌번호 원문 부재를 `<main>` 글자로만 봐 속성·바깥 요소 노출 미검증(지금 구현은 새지 않음) | 중간 | RULE-11 · label:metric-measures-wrong-scope |

## nit

| # | file:line | 내용 | 근거 조항 |
|---|---|---|---|
| 8 | broker-page.test.tsx:88-90 · subscription-manager.test.tsx:215-228 | EDGE-09 를 클래스 글자로만 확인(jsdom 배치 없음), `closest` 탐색 묶음(TQ1) | label:done-claimed-without-evidence |
| 9 | collector-health.test.tsx:198-213, :261-273 | 재요청·폴링을 한 경로 요청 수로만 셈 | label:metric-measures-wrong-scope |
| 10 | test/fixtures/backend-responses.ts:272 | 시각 `1763168400000` 이 2025 로 1년 어긋남, 기대값을 구현과 같은 식으로 만듦 | label:test-checks-own-expectation |
| 11 | subscription-manager.test.tsx:668 | `expect(main).toBeTruthy()` 늘 참 | label:test-asserts-nothing |
| 12 | test/fixtures/backend-responses.ts:38-39 | `SUBSCRIPTION_STATUS_BODY` mode `KIS_PAPER` 는 서버가 주지 않는 값(이번 변경분인지 미확인) | label:test-checks-own-expectation |

## 확인했으나 지적 안 함

- 내부 모듈 모킹(TQ5) 0, `.only`·`.skip`(TQ6)·await 누락(TQ3)·스냅숏(TQ2) 0. 대역은 fetch·localStorage·matchMedia·EventSource 경계뿐.
- fixture 모양은 collector-api·quant-worker·trading-api 실제 DTO 와 맞음. change-outcome 판정표도 서버 상태 문자열 전부와 맞음.
- subscription-manager.test.tsx:682-684 의 30ms 대기는 결정적이라 둠(늦은 응답은 마이크로태스크, 소스 전환 때 질의 취소).

## 사람 확인 필요

- KIS 두 모드가 함께 보고될 때 구독 관리 기본 모드: 1. paper 가 있으면 paper(추천) 2. 지금대로 live 명시 3. 고르기 전 «구독» 비활성.
