# step-6 리뷰 패널 (변경분 합동 + 시험 품질 렌즈, 2026-11-16)

> 대상: worktree `feature/trading-web-shadcn-rebuild` 기준 `347043e` 의 미커밋 step-6 변경분(브로커 연동, 수집 현황·구독 관리). 작성자 시험 증거: [test-evidence.md](./test-evidence.md).
> 자리: 코드(code-reviewer, [code-review.md](./code-review.md)) · 명세 정합(spec-reviewer, [spec-review.md](./spec-review.md)) · QA(tester, [qa.md](./qa.md)) · 시험 품질 렌즈(domain-expert, [test-quality.md](./test-quality.md)).
> 빠진 자리: 없음. 브랜치 리뷰어 상한(3회)은 사람이 «한 회차 더» 를 두 번 골라 코드·명세 정합 리뷰어를 띄움(2026-11-16).
> 건수: 코드 10 · 명세 정합 5 · QA 7 · 시험 품질 12 = 합치기 전 34 → 합친 뒤 30(같은 자리·같은 내용 4묶음: P01 셋, P02·P03·P16 둘씩). 충돌 2건(P09·P20)은 합치지 않고 두 판정을 함께 적음.
> 경로 기준 `frontend/trading-web/src/`.

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 원 ID | 근거 조항 |
|---|---|---|---|---|---|---|---|---|
| P08 | features/broker-accounts/broker-account-row.tsx:20 | 브로커에서 조회한 잔고가 같은 Query 키로 대사 E 에 넘어가지만 «조회 뒤 체결이 있었음» 안내의 기준점은 새 화면에서 비어 안내가 안 뜸(step-4 대사 동작 약화) | should-fix | 이 변경 | QA | 예 | F4 | label:stale-indicator |
| P01 | features/subscription-manager/subscription-manager.tsx:16 | 서버가 모드를 이름순(`live`,`paper`)으로 줘 `modes[0]` 기본이 실계좌 live, 카탈로그·구독 POST 가 live 로 나감. 상태 수신 뒤 키가 바뀌어 패널이 다시 그려지고 검색어 유실. fixture 는 paper 하나뿐이라 시험이 이 경로를 안 지남 | should-fix | 이 변경 | 코드+QA+시험 | 아니오 | B1 · F1 · 시험-1 | label:test-checks-own-expectation |
| P02 | pages/collector/collector-page.tsx:19 | 탭 패널이 숨으면 언마운트되어 일봉 수집 중 탭 왕복 시 «작업» 메뉴가 다시 켜지고 같은 `POST /api-quant/collect/daily` 가 한 번 더 나감, 첫 결과 건수는 사라짐(카탈로그 동기화도 같음) | should-fix | 이 변경 | 코드+QA | 아니오 | B2 · F2 | label:required-state-not-designed |
| P03 | features/subscription-manager/subscription-manager.tsx:32 | 구독 결과 토스트 영역이 체결 토스트 영역과 같은 자리(`fixed right-4 bottom-4 z-[60]`)라 겹침(코드 리뷰어 회귀 판정: 체결 토스트를 가림, 명세 정합은 «회귀 증명 안 됨») | should-fix | 이 변경 | 코드+명세 | 예 | S1 · 명세 범위 밖 | label:required-state-not-designed |
| P04 | features/subscription-manager/catalog-region.tsx:47 | 시장 필터가 검색 뒤에도 남는데 선택지는 새 결과에서 다시 뽑아, 선택 칸은 «전체» 로 보이나 옛 시장으로 걸러 표가 비고 복구 안 됨 | should-fix | 이 변경 | 코드 | 아니오 | B3 | label:required-state-not-designed |
| P05 | shared/api/subscription-sources.ts:47 | 카탈로그를 500건만 받고 시장·구독 상태 필터·더보기를 그 안에서만 돌려 KR 전 종목 카탈로그에서 501번째 이후가 말없이 빠짐(잘림 표시 없음), 서버 `market` 필터 미사용 | should-fix | 이 변경 | 명세 | 아니오 | R-02 | label:unbounded-output-truncation |
| P06 | features/broker-status/broker-status-region.tsx:34 | KIS 모의 카드 오류 문구가 v3 §3-7 «연동 상태를 불러오지 못했습니다» 가 아니고 공용 문구, §4 1행은 [x] | should-fix | 이 변경 | 명세 | 아니오 | R-01 | label:doc-claim-contradicts-code |
| P07 | features/collector-health/kis-source-card.tsx:34 | 소스가 끊김이어도 v2 §13-13 의 카드 상단 오류 줄이 없음. 모드가 여럿일 때 «소스 끊김» 정의는 사람 판단 | should-fix | 이 변경 | 명세 | 아니오 | R-03 | label:doc-claim-contradicts-code |
| P09 | features/subscription-manager/use-catalog-actions.ts:84 | 충돌: QA 는 일봉 수집 HTTP 504 를 «요청 실패» 로 단정하니 «결과 확인 필요» 로 둬야 한다(should-fix, 확신 중간). 코드 리뷰어는 배포 프록시 설정이 레포에 없고 Vite 개발 프록시엔 제한 시간이 없어 재현 근거가 없다며 후보에서 뺌 | should-fix(충돌) | 이 변경 | QA 대 코드 | 아니오 | F3 · 코드 반증 | label:required-state-not-designed |
| P10 | pages/collector/collector-health.test.tsx:114 | 4상태 시험 빈칸(WS 연결 줄 정상만, 슬롯·라우팅 로딩·빈 없음, 연결 계좌 로딩·구독 중 목록 로딩·KIS 요약 빈 없음)인데 §6 은 «영역마다 4상태 통과» | should-fix | 이 변경 | 시험 | 아니오 | 시험-2 | label:done-claimed-without-evidence |
| P11 | pages/collector/collector-health.test.tsx:296 | «받아 둔 값이 생기면 보인다» 시험이 `마지막 갱신 -` 만 확인, 시각 표시·최근 시각 선택을 증명 못 함 | should-fix | 이 변경 | 시험 | 아니오 | 시험-3 | label:test-asserts-nothing |
| P12 | shared/api/daily-collect.test.ts:53 | 일봉 수집 제한 시간을 구현 상수만큼 돌려 «5분»(300000) 값과 기한 전 대기가 고정 안 됨 | should-fix | 이 변경 | 시험 | 아니오 | 시험-4 | label:test-checks-own-expectation |
| P13 | shared/api/subscription-sources.test.ts:122 | «개수 필드 없으면 거부» 를 따로 검증 안 함(두 경우 모두 다른 이유로 실패) | should-fix | 이 변경 | 시험 | 아니오 | 시험-5 | label:done-claimed-without-evidence |
| P14 | pages/collector/subscription-manager.test.tsx:692 | «관측치 보기» 부재를 KIS 화면에서만 봄, FRED 행에서 확인 안 함(브로커 «미설정» 부재도 같은 꼴) | should-fix | 이 변경 | 시험 | 아니오 | 시험-6 | label:gate-skipped-on-some-path |
| P15 | pages/broker/broker-page.test.tsx:117 | 계좌번호 원문 부재를 `<main>` 글자로만 봐 속성·바깥 요소 노출을 못 잡음 | should-fix | 이 변경 | 시험 | 아니오 | 시험-7 | label:metric-measures-wrong-scope |
| P16 | features/subscription-manager/use-subscription-change.ts:57 | 성공 뒤 목록 재조회 전에 요청 중 표시를 풀어 같은 «구독» 재클릭 시 POST 2건(서버 멱등이라 상태 누적 없음) | nit | 이 변경 | 코드+QA | 아니오 | B5 · F5 | label:required-state-not-designed |
| P17 | features/collector-health/use-collector-health.ts:22 | «마지막 갱신» 이 성공한 요청 중 최근 시각이라 한 줄이 계속 실패해도 머리 줄은 신선해 보임(실패 줄엔 오류 줄 있음) | nit | 이 변경 | QA | 아니오 | F6 | label:failure-or-absence-reported-as-value |
| P18 | features/subscription-manager/change-outcome.ts:1 | 200 인데 모양이 다르거나 동기화·구독 변경 중 연결이 끊기면 «요청 실패» 로 보임(모두 재실행해도 누적 없음) | nit | 이 변경 | QA | 아니오 | F7 | label:required-state-not-designed |
| P19 | features/subscription-manager/subscribed-region.tsx:44 | KIS 구독 중 목록 이름을 현재 검색 카탈로그에서 찾아 검색하면 이름이 «-» 로 바뀜 | nit | 이 변경 | 코드 | 아니오 | B4 | label:required-state-not-designed |
| P20 | pages/collector/subscription-manager.test.tsx:682 | 충돌: 코드 리뷰어는 실제 30ms 대기 뒤 부정 단언이라 늦으면 거짓 초록(TT16, nit). 시험 품질 렌즈는 늦은 응답이 마이크로태스크로 처리되고 소스 전환 때 질의가 취소돼 결정적이라 둠 | nit(충돌) | 이 변경 | 코드 대 시험 | 아니오 | R1 · 시험 확인 | TT16 |
| P21 | features/subscription-manager/use-source-data.ts:26 | `subscriptionStatus`·`kisWsHealth` Query 정의를 새 파일 4곳에 복사(기존 포함 6곳) | nit | 이 변경 | 코드 | 아니오 | R2 | FE1 |
| P22 | features/subscription-manager/use-catalog-actions.ts:72 | 동기화 무효화가 `subscriptionInvalidationRoots(...)[1]` 배열 순서에 기대고 키 글자를 따로 씀 | nit | 이 변경 | 코드 | 아니오 | R3 | label:redundant-work-per-item |
| P23 | features/subscription-manager/use-subscription-change.ts:26 | 주석이 종결어미 문장 | nit | 이 변경 | 코드 | 아니오 | R4 | C12 |
| P24 | features/collector-health/kis-source-card.tsx:47 | v2 §13 의 새로 고침 진행 표시·슬롯 막대·구독 종목 수가 빠짐 | nit | 이 변경 | 명세 | 아니오 | R-04 | label:doc-claim-contradicts-code |
| P25 | features/broker-status/broker-status-region.tsx:19 | API 가 없어 뺀 «마지막 수신 시각»(→ 마지막 연결)·KIS 외 소스 연결 요약이 v3 §11 에 기록 안 됨 | nit | 이 변경 | 명세 | 아니오 | R-05 | label:stale-doc-after-change |
| P26 | pages/broker/broker-page.test.tsx:88 | EDGE-09 확인이 클래스 글자만 봄(jsdom 배치 없음), §6 문구를 «클래스만, 실제 폭은 step-7» 로 | nit | 이 변경 | 시험 | 아니오 | 시험-8 | label:done-claimed-without-evidence |
| P27 | pages/collector/collector-health.test.tsx:198 | «실패한 줄만 다시 요청»·30초 폴링을 한 경로 요청 수로만 셈 | nit | 이 변경 | 시험 | 아니오 | 시험-9 | label:metric-measures-wrong-scope |
| P28 | test/fixtures/backend-responses.ts:272 | fixture 시각이 2025 로 1년 어긋나고 기대값을 구현과 같은 식으로 만듦 | nit | 이 변경 | 시험 | 아니오 | 시험-10 | label:test-checks-own-expectation |
| P29 | pages/collector/subscription-manager.test.tsx:668 | `expect(main).toBeTruthy()` 가 늘 참 | nit | 이 변경 | 시험 | 아니오 | 시험-11 | label:test-asserts-nothing |
| P30 | test/fixtures/backend-responses.ts:38 | `SUBSCRIPTION_STATUS_BODY` mode 가 서버가 주지 않는 `KIS_PAPER`(서버는 소문자 `paper`·`live`) | nit | 이 변경 | 시험 | 아니오 | 시험-12 | label:test-checks-own-expectation |

## 넘길 사항

- 사람 판단: P01 KIS 기본 모드, P07 «소스 끊김» 정의, P05 카탈로그 잘림 처리.
- KIS 구독 두 경로 통합(step-6 §8 1행)은 백엔드 단계 findings 로.
