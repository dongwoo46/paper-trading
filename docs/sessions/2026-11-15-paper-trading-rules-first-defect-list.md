# 세션 인계 — 규칙 먼저 세우기 — 찾아 둔 결함 목록과 새 규칙 후보, 구현은 규칙 완성 뒤

> devkit v0.95.0 · 작성 2026-11-15 · 상태: open
> 🧠 대화 컨텍스트가 살아있는 동안 *메인 세션이 직접* 채운다. **자동 주입되는 내용(CLAUDE.md·rules·훅 주입·메모리)과 파일로 이미 남은 내용은 넣지 않는다** — 다음 세션도 자동으로 받거나 읽을 수 있다. *대화에만 있는* 정보가 우선. 모르면 추측으로 메우지 말고 "미상" + ASK([ask-and-fallback]).
> 📎 **이 일을 구속하는 설계·제안·결정 문서는 주입되지 않는다 — 주입되지 않는 근거 문서는 0절에 가리킨다.** 파일에 있다고 읽히는 게 아니다. 가리키지 않으면 그 조건이 할 일 목록에서 조용히 빠진다.
> 📌 **상태는 3단계** — `open`(대기: 아무도 안 집음) → `in-use(시각 · 세션id)`(어느 세션이 이어받아 진행 중 — 다른 세션은 이 문서를 집지 않는다) → `done(날짜)`(남은 일 전부 끝 → `docs/archive/sessions/` 로 이관). 표시는 손으로 고치지 말고 `session-handoff.js` 의 `take`·`release`·`done` 으로 바꾼다(마커 문법이 곧 잠금이다).

## 0. 근거 문서
- docs/features/running/trading-api-money-state/development-plan.md — 구속: A갈래 PR 순서 §5(A2~A6), 사람 결정 §8-1(DEC-01~08), O1~O5 §1-2, 기계 검사 경계 D-08 — 처분: 미룸(규칙 배선 완료 뒤 구현 세션)
- rules/backend-api.md — 구속: 새 조항 후보 1·2 가 들어갈 자리(PTB4 옆) — 처분: 넘김(§4 규칙 배선 세션)
- rules/data-access.md — 구속: 후보 6 이 PTD5 보강 — 처분: 넘김(§4)
- rules/failure-handling.md — 구속: 후보 5·7·8 자리 — 처분: 넘김(§4)
- rules/tests.md — 구속: 후보 3·9 자리 — 처분: 넘김(§4)
- docs/audits/2026-11-15-quality-audit.md — 구속: §3 기준 충돌(시간대 M6 «레포 예외로 둠») — 처분: 넘김(§4 후보 4)

## 1. 목표 (무엇을 만들고 있었나)
- GL1: 찾아 둔 결함을 막는 규칙을 소비 레포에 먼저 세우고, 규칙이 확정된 뒤 구현한다 — 사람 «지금 너가 찾아넨 a1~a10? 까지 내용 규칙이 먼저 지정되고 ddd, eda, tdd등 소비레포에서 내가 여기서 규칙을 먼저 세우고자했거든 이게 규칙이 지어지고 나면 개발구현을 진행해야할거같아» (2026-11-15)
- GL2: 규칙 배선은 다른 세션이 맡고 그때까지 코드 작업은 전부 대기, 찾은 문제점은 인계문서에 둔다 — 사람 «다른세션에서 나중에 paper-trading 규칙 배선할테니까 일단 다 기다리자», «a1~a10? 까지 그거 문제점 너가 찾은거 세션인계에 놔두고 구현은 다른 세션에서 규칙완성할떄» (2026-11-15)

의도: 사용자는 paper-trading 을 DDD·EDA·TDD 기준 포트폴리오로 만들려 한다. 코드부터 고치면 같은 결함이 다시 생기므로, 결함마다 그것을 막는 규칙 조항을 먼저 두고 그 규칙으로 구현·리뷰하려 한다. 이 문서는 앞 인계문서(§6)의 «PR #53 QA 3회차부터» 순서를 대체한다. 앞 문서는 다른 라이브 세션이 그 worktree 를 써서 이 세션이 편집하지 못했고(worktree 게이트), 사람이 «새 인계문서»를 골랐다.

## 2. 진행 상태 (기억 아닌 파일·git 대조 후 기록)
- **완료:**
  - 결함 → 규칙 대조(읽기만, 코드·규칙 변경 0): 레포 rules/ 5개 전문, 팀 규칙 dev-team/time.md·tests.md·failure-handling.md(FH1~FH6)·backend-api.md(DD10·DD11)·security-privacy-config.md(개인정보 로그 조항), 감사 보고서 §3, development-plan.md §1~§8 을 읽고 대조. 결과는 §3 표
  - PR #53(A1, fix/trading-api-money-state) 확인: head 93cbd18 = 원격, 열림, 병합 가능, collector-api·trading-web CI success, trading-api CI 결과 미확인(빈 값). 미커밋은 backend/trading-api/docs/proposals/·review/docs/ 로컬 원장뿐
- **진행 중:** 없음
- **남음:**
  - 새 조항 후보 9건 문안 작성과 사람 선택(§3 표 B) — 규칙 배선 세션 몫
  - O1~O3 정책 결정(§3 표 C) — 정책이 정해져야 조항을 쓸 수 있음
  - 규칙 확정 뒤 구현: PR #53 QA 3회차 → 머지 → O5 매도 대금 PR → A2~A6 (development-plan.md §5)
  - 앞 인계문서(§6) 정리: 이 문서가 순서를 대체했으니, 그 문서를 이어받는 세션은 이 문서를 먼저 볼 것

## 3. 핵심 결정과 이유

**A. 이미 규칙이 있는 결함(새 조항 불필요)**

| 결함 | 무엇이 틀렸나 | 잡는 조항 |
|---|---|---|
| #127 | `BigDecimal ==` 비교 | 레포 backend-api PTB4 |
| #17, B갈래 X3 | 트랜잭션 안 KIS 호출 | 레포 data-access PTD2, failure-handling PTF3 |
| #249 | 멱등 키 동시 충돌이 500 | 레포 PTB9·PTD3 |
| #250 | 같은 멱등 키 다른 본문에 기존 주문 반환 | 팀 failure-handling FH2(다른 본문은 4xx) |
| #22 | 주문 목록 상한 없음 | 팀 data-access DA19 |
| R2-N4 | 로그에 KIS 계좌번호 | 팀 security-privacy-config 개인정보 로그 조항 |
| #219, #551 | 호출 횟수만 단언, 시험 이름과 단언 반대 | 팀 tests(내부 호출 횟수 단언 금지, T6 이름 규칙) |
| C갈래 L1, D갈래 D1 | 포트 없음, 도메인·영속 혼합 | 레포 PTB8, PTB1 |

**B. 규칙이 없는 결함 → 새 조항 후보 9건(사람 선택 전, 문안 미작성)**

| 후보 | 막을 결함 | 넣을 자리 | 비고 |
|---|---|---|---|
| 1. 돈 계산 중간 반올림 금지, 돈 열 numeric(28,12), 반올림은 평균가 표시(나눗셈 자리 명시)와 수수료 체결 건별 원 미만 절사만 | P-05, R2-N2, #245 | backend-api PTB4 옆 | 사람이 이 세션에서 먼저 고름. 근거: 사람 «돈은 반올림같은거하면안되는데?», DEC-01 확정(삼성증권 안내·국고금 관리법 제47조②, KIS 미확인 잠정) |
| 2. 금액 규칙(평균가, 해제액, 수수료)은 도메인 메서드 한 곳, 서비스는 재계산 금지 | #8, #108, #253, #245, #252 중복 | backend-api | 팀 DD11(도메인 로직 누수 금지)의 Kotlin 형태. 신호: main 호출처 0 인 도메인 규칙 |
| 3. 시험의 `BigDecimal` 단언은 `compareTo`(또는 `isEqualByComparingTo`) | #552, #324 | tests | PTB4 의 지목 경로가 src/main 뿐이라 시험 파일에 안 닿음 |
| 4. 시간 레포 예외: `Instant` + timestamptz UTC, `jdbc.time_zone: UTC`, 마이그레이션 시각 열도 timestamptz, `Instant.now()` 대신 시계 주입 | 감사 M6 #320·#635, F4 #125·#251 | 새 rules/time.md | 사람이 먼저 고름. 팀 time.md 는 KST naive 잠금 원칙이고 지목 경로가 ts·js·py 뿐. 감사 §3 에서 사람 «레포 예외로 둠» |
| 5. 요율·정책은 처리 시각이 아니라 체결 시각(`executedAt`)으로 조회 | #126 | failure-handling PTF4 옆 | 늦게 온 KIS 체결 통지에 새 요율이 붙음 |
| 6. `clearAutomatically` 벌크 쿼리 뒤에는 앞서 읽은 엔티티를 고치지 않음(다시 읽거나 벌크를 마지막에) | O5 매도 대금 미입금 | data-access PTD5 보강 | PTD5 는 flush+clear 를 요구할 뿐 분리된 엔티티 변경 유실은 안 막음. 재현: Testcontainers 재조회 예수금 증가분 0 |
| 7. 브로커에 접수된 주문(externalOrderId 있음)은 로컬만 취소·변경하지 않음 | #20 | failure-handling | 실계좌와 로컬 상태 갈림. DEC-04a(사용자 취소 501)가 임시 형태 |
| 8. 외부 진입점(웹소켓, Redis 리스너, 스케줄러)은 한 건 처리 예외를 경계에서 잡아 주문·체결 id 와 기록하고 연결·루프를 유지 | R2-N1 | failure-handling | 팀 FH6(부분 실패 기록)의 진입점 형태 |
| 9. 린트 기준선·ArchUnit 동결: 늘리기 금지, 기준선 파일 이동·detekt 서명 변경 시 그 파일 린트도 고침, 해결된 동결 줄만 사람 승인 뒤 삭제, 갱신 옵션 금지, build.gradle 주석·실패 메시지 안내 | R3-1, D-08 | tests 또는 새 문서 | 사람이 먼저 고름. R3-1 은 사람 «정책으로 받음» |

**C. 정책이 먼저 필요한 결함(조항 못 씀)**

| 결함 | 무엇이 틀렸나 | 정할 정책 |
|---|---|---|
| O1 | 매수 수수료가 예수금에서 안 빠짐(매도는 순대금에서 뺌) | 매수 수수료 차감 여부·모드별 |
| O2 | 시장가 매수 잠금 = 접수 시세 × 수량, 체결가가 높으면 다른 주문 잠금 소진·체결 실패 | 잠금 여유율 또는 체결 때 추가 잠금 |
| O3 | 다건 체결 매도 정산이 마지막 체결 1건만 담음 | 정산 단위(체결별·주문별) |

- 결정: 범위는 «결함 전체 → 규칙»(사람, 이 세션). 처음 고른 3건(반올림 금지, 기준선 안내, 시간 예외)은 표 B 의 1·9·4 로 합침.
- 결정: PR #53 은 규칙 작업 동안 «그대로 두기»(사람 팝업). 머지·QA 하지 않음.
- 결정: 규칙 배선은 다른 세션이 함(사람). 이 문서는 그 세션과 이후 구현 세션의 입력.

## 4. 다음 첫 행동
이어받기 한 줄: 규칙 배선 확인 → 결함 대조 → A1 QA 3회차

- 다음 첫 행동: 다른 세션의 paper-trading 규칙 배선이 끝났는지 확인 — fetch 뒤 origin/main 의 rules/ 변경 로그와 `gh pr list` 의 규칙 PR. 안 끝났으면 코드 작업을 시작하지 않고 사람에게 알린다 — 섬김: GL2
- 끝났으면: §3 표 B 9건과 표 C 3건이 새 규칙에 반영됐는지 하나씩 대조(어느 조항 ID 가 막는지), 빠진 것은 사람에게 묻는다 — 섬김: GL1
- 그다음 구현(규칙 확정 뒤): worktree /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-money-state 에서 PR #53 QA 3회차(test-design 스킬, devkit:tester, 범위 `2f68e03..93cbd18`, 앞 회차 review/panel.md·rereview-1.md, 새 규칙 조항 ID 를 근거로) → 사람 머지 → O5 PR(최신 main 새 worktree, bugfix TDD) → A2~A6 — 섬김: GL1

## 5. 주의·함정
- 앞 인계문서는 repo-rules-spring-ddd worktree 에 있고, 그 worktree 를 다른 라이브 세션이 쓰면 worktree 게이트가 편집을 막는다. 면제는 `DEVKIT_WORKTREE_EXEMPT=1` 로 세션을 새로 시작해야만 된다.
- 규칙 커밋 게이트: rules/ 를 바꾸는 커밋은 새 차수 증거 문서(docs/eval/rule-change/…-rN.md, 지금 main 마지막은 r9)와 마커 줄, «공식 근거 대조» 절이 필요하다.
- 팀 time.md 는 잠금 원칙(사람만 수정)이라 후보 4 는 팀 규칙을 바꾸지 않고 레포 예외로 적는다.
- `repo-rules-migration` worktree(e510634, 미커밋 0)가 있다 — 규칙 배선 세션의 자리일 수 있으니 이 세션 쪽에서 건드리지 않는다.
- 이 worktree 의 backend/trading-api/docs/proposals/·review/docs/ 는 로컬 원장이라 커밋 금지.

## 6. 관련 파일·경로
- 앞 인계문서(순서는 이 문서가 대체): /Users/dongwoo/Desktop/paper-trading/.worktrees/repo-rules-spring-ddd/docs/sessions/2026-11-15-paper-trading-quality-ddd-eda-tdd.md (상태 open)
- 이 worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-money-state (fix/trading-api-money-state, PR #53, head 93cbd18)
- 리뷰 회차: docs/features/running/trading-api-money-state/review/panel.md, rereview-1.md
- 팀 규칙: /Users/dongwoo/.claude/plugins/cache/allosta-internal/devkit/0.95.0/rules/dev-team/

## 7. 검증 상태
- 코드·규칙 변경 없음 → 빌드·시험 미실행
- PR #53: `gh pr view 53` = OPEN, MERGEABLE, head 93cbd18, trading-api CI 결론 빈 값(미확인)
