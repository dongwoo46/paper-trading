# 세션 인계 — paper-trading DDD·EDA·TDD 품질 기준 수립과 리팩터링

> devkit v0.95.0 · 작성 2026-11-15 · 상태: open
> 🧠 대화 컨텍스트가 살아있는 동안 *메인 세션이 직접* 채운다. **자동 주입되는 내용(CLAUDE.md·rules·훅 주입·메모리)과 파일로 이미 남은 내용은 넣지 않는다** — 다음 세션도 자동으로 받거나 읽을 수 있다. *대화에만 있는* 정보가 우선. 모르면 추측으로 메우지 말고 "미상" + ASK([ask-and-fallback]).
> 📎 **이 일을 구속하는 설계·제안·결정 문서는 주입되지 않는다 — 주입되지 않는 근거 문서는 0절에 가리킨다.** 파일에 있다고 읽히는 게 아니다. 가리키지 않으면 그 조건이 할 일 목록에서 조용히 빠진다.
> 📌 **상태는 3단계** — `open`(대기: 아무도 안 집음) → `in-use(시각 · 세션id)`(어느 세션이 이어받아 진행 중 — 다른 세션은 이 문서를 집지 않는다) → `done(날짜)`(남은 일 전부 끝 → `docs/archive/sessions/` 로 이관). 표시는 손으로 고치지 말고 `session-handoff.js` 의 `take`·`release`·`done` 으로 바꾼다(마커 문법이 곧 잠금이다).

## 0. 근거 문서
- rules/backend-api.md — 구속: PTB1 도메인/영속 분리, PTB7 계층 지도(엄격), PTB8 포트 위치, PTB9 application Spring 허용 목록 — 지금 코드는 위반 상태(ArchUnit 이 동결) — 처분: 넘김(§4 전수 감사 뒤 리팩터링)
- rules/data-access.md — 구속: PTD1~PTD5(트랜잭션은 유스케이스에만, flush+clear, 영속 예외는 어댑터가 바꿔 트랜잭션 밖에서 잡음) — 처분: 넘김(§4 감사 기준)
- rules/async-external.md — 구속: PTA2 시세 유실 허용이되 매칭·청산은 놓친 구간 고가·저가 재대조로 복구, 그 밖의 돈·상태 Pub/Sub 은 원본 대조 복구 — 코드에 복구 경로 없음 — 처분: 넘김(§4 리팩터링)
- rules/failure-handling.md — 구속: PTF1~PTF6. #2471 머지 시 PTF1~PTF5 사본 삭제, PTF5 이산 날짜 예외는 제안 판본에 없으면 남김 — 처분: 넘김(§4)
- rules/tests.md — 구속: PTT1 trading-api PostgreSQL·Redis 어댑터는 Testcontainers 실제 엔진 시험 — 처분: 넘김(§4 리팩터링 시험)
- docs/eval/rule-change/2026-11-15-repo-rules-spring-ddd.md — 구속: 팀 규칙 모순 대조 표, 조항 추가 시 같은 표에 행 추가 — 처분: 구속 없음(증거 기록)
- docs/eval/rule-change/2026-11-15-repo-rules-spring-ddd-r3.md — 구속: 3차 추가분 공식 근거 대조 — 처분: 구속 없음(증거 기록)
- docs/eval/rule-change/2026-11-15-repo-rules-spring-ddd-r4.md — 구속: 계층 조항 PTB7~PTB9 공식 근거 대조 — 처분: 구속 없음(증거 기록)
- docs/eval/rule-change/2026-11-15-repo-rules-spring-ddd-r5.md — 구속: PR #48 1차 리뷰 지적 처분 표 — 처분: 구속 없음(증거 기록)
- docs/eval/rule-change/2026-11-15-repo-rules-spring-ddd-r6.md — 구속: PR #48 재리뷰 R1~R10 처분 표 — 처분: 구속 없음(증거 기록)
- 없음: A갈래 계획·설명 문서는 아직 main 에 없고 trading-api-money-state worktree(PR #53)에만 있어 이 절에 경로로 못 적음 — 계획 위치는 §4 «(네 번째 세션)» 블록 참고. 계획 구속: A갈래 PR 순서 §5, 사람 결정 §8-1(DEC-01~08·열 확장·O5 순서), 경계 §9(trading-api-money-state worktree·PR #53 에만 있음) — 처분: 넘김(§4)

## 1. 목표 (무엇을 만들고 있었나)
- GL1: paper-trading 코드를 DDD·EDA·TDD 기준에 맞게 리팩터링해 품질을 끌어올린다 — 사람 «지금 코드적으로 ddd, eda, tdd 등에 어긋나는게 있다면 리팩터링 그대로 해야해 훨씬 코드 퀼리티를 높여야해» (2026-11-15)
- GL2: 레포 규칙은 devkit 팀 규칙과 충돌·모순 없이 둔다 — 사람 «devkit에 충돌나거나 모순되지않는 규칙을 여기에 넣어야하는거야» (2026-11-15)
- GL3: 결과물이 국내 주요 테크 기업(네카라쿠배당토, 강남언니) 기준을 통과할 수준 — 사람 «paper-trading을 완성하고나서 나온 결과물은 무조건 다른 곳에서도 다 합격해야한다» (2026-11-15)
- GL4: 관련 채용공고를 Chrome 으로 빠짐없이 찾아 career-log 에 등록 — 사람 «공고 다제대로 찾아봐 chrome brower이용해서 채용공고 내용 가져오면되잖아» (2026-11-15)
- GL5: 코드 수준 아키텍처(계층·클린)를 레포에 담고, devkit 에 없는 것은 제안에 더한다 — 사람 «Code Level Architecture (layered architecture, clean architecture 이것도 담겨져 있어야해 paper-trading에 그리고 devkit에 없는거 찾아서 제안에 같이추가해서 넣어줘» (2026-11-15)

의도: 사용자는 paper-trading 을 포트폴리오로 써서 위 기업 백엔드에 지원하려 한다. 완료 기준은 «quality-audit 원장 blocker 0 + ArchUnit 구조 시험 통과 + 등록 공고별 요구 역량↔증거 표»(사람 승인 2026-11-15). 이 세션에서 ArchUnit·ktlint·detekt 를 빌드에 넣어 «설계를 빌드가 강제»하는 증거를 만들었다.

## 2. 진행 상태 (기억 아닌 파일·git 대조 후 기록)
- **완료:**
  - 공고: 1차 3건 + 2차 71건 등록, 중복 1건(쿠팡 6810667) 삭제 → ~/career-log/jds/ 95개. 카카오 본사·네이버·카카오페이는 새 백엔드 공고 없음. 마감일은 새 공고 전부 확인필요
  - PR #48(chore/repo-rules-spring-ddd, head bfcb0aa, 푸시됨): 계층 조항 PTB7~PTB9 + 1차 리뷰 지적 전부(6c4a839) + 재리뷰 R1~R10(bfcb0aa)
  - PR #49(chore/trading-api-arch-guard, head 77e770e, 푸시됨): ArchUnit 1.5.1 시험 13개(동결 저장소 잠금 allowStoreCreation/Update=false), ktlint 14.2.0·엔진 1.8.0(intellij_idea 스타일, 기준선 894, ktlint 설정 Kotlin 2.2.21 고정), detekt 1.23.8(기준선 243, detekt 설정 Kotlin 2.0.21 고정), 기준선 증가 차단 태스크 verifyLintBaselinesNotGrown, CI 가 test ktlintCheck detekt 실행. 1차 리뷰 blocker·지적 전부 반영(40b4a35, 77e770e). e6a2695 시점 CI 초록
  - devkit #2471(head ce5482d): 3차 DD16~DD18(계층 지도·출력 포트 소유·빌드 강제) + 2차 why.html 본문 복원(1ad2e15) + 4차 팀 규칙 지목 신호의 JVM·Spring 누락(ce5482d)
  - 설명 페이지(비공개): https://claude.ai/artifact/HqYNobfQftVS8kUhHidWAm (ArchUnit·ktlint·detekt 설명)
  - (2026-11-15 이어받은 세션) PR #48 머지 — main 655a4f1(head bfcb0aa). 리뷰 상한 3회에서 사람 «일부만 머지» → 76938ce 는 브랜치 chore/repo-rules-clean-arch-ptb1 로 보존 후 #48 브랜치를 bfcb0aa 로 강제 푸시(사람 승인)
  - PR #49 머지 — main 9d3d57b(head 47191cd). 3회차 리뷰 blocker 0, R2-1(기준선 우회)을 (파일, 규칙)·detekt ID 단위 비교로 고침
  - 후속 PR #50(chore/repo-rules-clean-arch-ptb1) 열림 → 1회차 리뷰(blocker 0, should-fix C-1~C-3) → 사람 «3건 고친 뒤 머지»·C-1 «@Async 허용» → 수정 푸시 head d5665fa(c791289 = origin/main 병합, 1f85ddc = ApplicationLayerRules.kt·ApplicationLayerRulesTest.kt·archfixture 픽스처, d5665fa = 규칙 8차 + r8 증거). CI 76938ce 초록, d5665fa CI 미확인
  - 감사 준비 끝: worktree /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-quality-audit (chore/trading-api-quality-audit, main 9d3d57b, 미커밋). run 폴더 docs/audits/runs/2026-11-15-0500/ 에 Kotlin 렌즈 11장(lenses/), scope.json(인스턴스 42개 = 파일 31 + repo 11, 판정 13,374자리, 최대 596), tools/manifest.json(ktlint·detekt·ArchUnit ran, grep 22행 per-target), 빈 out/. merge 가 스키마를 읽는 것 확인(인스턴스 누락만). measure.md 는 Python 렌즈 기준이라 낡음
  - (2026-11-15 세 번째 세션) PR #50 머지 — main 1ce2477(head 79ca5e1). C2-1 고침(da5c1bf, 두 규칙 @ArchTest 등록, 전 초록·후 빨강 실측), C2-3 고침(b4c443a), C2-2 는 사람 «구절 빼고 후속» → 6bdefbd(r9). 3회차 재리뷰 blocker 0, 후속 C3-1(픽스처 시험이 등록 누락을 못 잡는 구조). 판정은 PR #48 사슬 옛 형식이라 1회차 2-1 절을 뺀 사본으로 계산(exit 0). 후속 10건 findings 원장(79ca5e1). CI 6작업 success. paper-trading-a0 에 알림 보냄·수신 확인
  - 전수 감사 워크플로 실행 시작(wf_4fefc0e2-88b, 워커 6, 감사자 → sonnet 기록자가 out/ 에 쓰고 JSON.parse 검증)
- **남음:**
  - (옛 기록, 위에서 해결) PR #50 2회차: 🔴 blocker C2-1 — 새 규칙 asyncOnlyOnAfterCommitListenerMethodsRule·applicationClassesAreNotAsyncRule 이 본 분석 ArchitectureRulesTest 에 @ArchTest 로 등록 안 됨 → 허용 규칙이 Async 를 통째로 면제해 application 어디에 @Async 를 붙여도 CI 초록(재리뷰·QA 둘 다 확인). 고침: 두 규칙을 동결 없이 @ArchTest 등록, 메서드 규칙은 .allowEmptyShould(true)(지금 대상 0개라 «failed to check any classes»). 회귀 시험: src/main application 에 @Async 일반 메서드·클래스 수준 → ArchitectureRulesTest 빨강 확인. 같은 PR 의 should-fix C2-2(maker 가 승인 범위 밖으로 넣은 C-4 구절: AFTER_ROLLBACK 리스너 REQUIRES_NEW 요구 ↔ 그 단계 @Async 금지 모순 — 추천은 구절을 빼고 후속), nit C2-3(새 주석 3곳 종결어미). QA 덜 급한 빈틈(바깥 선언 메타 @Async, 바깥 부모 상속 메서드, 바깥 인터페이스 추상 메서드)과 «메타 AFTER_COMMIT 리스너 오탐» 사람 판단은 findings 로
  - PR #50: 고친 뒤 3회차 재리뷰(이 브랜치 리뷰어 2회 사용, 상한 3회) + CI → 사람 머지 → paper-trading-a0 세션에 PR 번호·main 머지 커밋 해시를 SendMessage(그 세션은 그때까지 rules/ 세 파일 안 건드림)
  - stash@{0}(03d2b6b «ktlintFormat 부작용(의도 밖 서식 변경)», PR #50 maker 가 남김): 사람 «지움» 선택 — bash-guard 가 승인 코드 XWEQ 를 요구(사람이 메시지 첫 줄에 `승인 XWEQ`). 코드가 바뀌었을 수 있어 다시 실행해 새 코드를 받을 것. 다른 stash 는 남의 것이니 건드리지 말 것
  - R3-1(#49 기준선 비교가 파일 이동·detekt 서명 변경도 막음): 사람 결정 «정책으로 받음»(손대는 파일은 린트도 고친다). 안내 문구(build.gradle 주석·실패 메시지)는 후속 PR
  - 전수 감사 실행: 사람 «전체 11장», «워크플로로 실행» 승인. 아직 미실행(맥 부하 게이트로 막힘). 스크립트 골격은 §4. 결과 → `node <devkit>/tools/quality-audit.js merge <run>` → report.md 를 docs/audits/2026-11-15-quality-audit.md 로, latest/ 복사, findings 기록 → 리팩터링 계획(tech-planning) 사람 승인 → 작은 PR TDD 리팩터링(PTB1 도메인 분리, PTA2 구간 고저 재대조 복구 경로, divide(HUNDRED) 2곳 등). 준비 에이전트가 남긴 기준 충돌 5건(PTB1·PTD4·PTA2 는 #50 머지로 풀림, PTT1↔PTB8, 시간대 조항 없음)은 감사 뒤 사람 결정
  - 이 세션이 만든 분리 worktree .worktrees/qa-pr50(detached d5665fa)는 QA 끝 — 지워도 됨(git worktree remove). .worktrees/repo-rules-clean-arch-ptb1 은 PR #50 작업 자리
  - devkit 제안: quality-audit Kotlin·Spring 지원(파일 선택기 + 렌즈 Kotlin 판본) — #2471 에 차수로 추가(새 PR 금지 지시)
  - 공고별 요구 역량↔코드 증거 표(리팩터링이 끝나 갈 때)
  - career-log 대기 큐(BiocomKR/devkit#2450 등 머지 PR 판정) — 사용자 요청 처리 뒤 sonnet 서브에이전트로

## 3. 핵심 결정과 이유
- 층 나누기: 스택 무관 원칙 → devkit 팀 규칙 제안 / Spring·JPA·Kotlin → 이 레포 rules/. devkit 제안은 새 PR 금지, #2471 에 차수로 추가(사람 지시). proposal-submit 재제출은 댓글만 달아서, 스크래치 임시 클론으로 proposal 브랜치에 직접 커밋·푸시.
- 아키텍처(사람 팝업 2026-11-15): 클린(포트·어댑터). 포트는 application/<컨텍스트>/port, 공유 포트는 application/common/port, 포트 요청·결과 타입도 port 패키지. application Spring 은 @Service·org.springframework.transaction.annotation + 리스너 어노테이션(transaction.event·context.event)만. 계층 지도 «엄격»: presentation→domain 은 domain.enums·domain.event 만, infrastructure→application 은 port 만, 최상위 common 은 Spring 과 네 계층 금지. 스케줄러·Redis 리스너 같은 외부 진입점은 presentation 에서 유스케이스만 부르고 @Transactional 은 유스케이스에만. domain 금지에 org.hibernate 추가.
- AFTER_COMMIT 리스너(사람 2026-11-15 «호출 대상으로 나눔»): 유스케이스를 부르거나 결과 기록 트랜잭션을 여는 리스너는 application, 어댑터만 부르는 알림·SSE 리스너는 infrastructure. SlackNotificationEventHandler·ExecutionSseEventHandler 는 옮기지 않음. PR #48 PTB7 에 이미 이렇게 적혀 있음 — 결정 기록만 남기면 됨(r6 또는 r7 증거에).
- 시세 유실 복구(사람): 시세 메시지는 유실 허용, 미체결 지정가·손절은 놓친 구간 고가·저가(예: 분봉)로 재대조. «최신 가격 재대조»는 터치 후 되돌아간 틱을 못 살려 기각. 데이터 출처는 구현 때 정함.
- detekt 1.23.8 은 Kotlin 2.0.21 빌드라 detekt 설정만 2.0.21 고정(사람 선택). ktlint 는 intellij_idea 스타일(894건 < official 2,624건, 내가 정함·되돌릴 수 있음).
- 리뷰 지적은 should-fix 까지 같은 PR 에서 고침(사람 선택 «전부 이 PR에서»).
- 웹 페이지 읽는 서브에이전트는 Sonnet(사람 지시).
- (2026-11-15 이어받은 세션) 클린 아키텍처는 단순 CRUD 도 분리(사람 «paper-trading은 클린아키텍쳐로 만들건데», «규칙도 바꿔야지»): PTB1 은 모든 도메인 모델 순수 Kotlin, JPA 엔티티는 infrastructure 영속 어댑터에만, 예외는 «얇은 도메인 모델 허용»뿐. 규칙은 리팩터링하며 다시 다듬는다(사람 «어차피 나중에 규칙 리펙터링할거지»).
- AFTER_COMMIT 결과 기록 리스너는 application 에 두고 @Transactional 없이 REQUIRES_NEW 유스케이스를 부르며 @Async(상한 있는 실행기)로 돈다(사람 «@Async 허용»). 기각: 동기 유지(원래 커넥션을 쥔 채 외부 호출+두 번째 커넥션), 아웃박스 전환(지금은 과함).
- PTA2: 종목 직렬화(단일 소비자·종목 락)와 updatedAt 비교(낡은 시세 폐기) 둘 다 필수.
- 리뷰 상한(브랜치당 리뷰어 3회): 상한에서 사람은 «일부만 머지»를 골랐다. 팝업 선택지 라벨은 게이트 문구와 똑같이(«일부만 머지»·«한 회차 더»·«닫고 재설계», «(추천)» 덧붙이면 게이트가 답을 못 읽음).
- R3-1 정책: 기준선에 든 파일을 옮기거나 detekt 항목 서명을 바꾸면 그 파일 린트도 고친다(사람 «정책으로 받고 지금 머지»).
- 감사 도구 Kotlin 미지원 → «제안 + 레포 규칙으로 감사»(사람). 감사 범위는 trading-api 모듈, 렌즈 전체 11장, 실행은 워크플로(사람 승인 — 결과 JSON 42개를 대화로 받으면 컨텍스트가 넘침).
- 품질 기준(사람 «완벽한 최고의 품질»): 측정 가능한 완료 기준은 그대로 «원장 blocker 0 + ArchUnit 통과 + 공고별 역량↔증거 표».

## 4. 다음 첫 행동
이어받기 한 줄: A1 QA 3회차 → PR53 머지 → 매도대금 PR → A2

**(2026-11-15 네 번째 세션 끝 상태 — §2·§3·§5 보강도 이 블록에 모음)**
- 다음 첫 행동: PR #53(A1) QA 3회차 재리뷰 — worktree /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-money-state(fix/trading-api-money-state, head 93cbd18 푸시됨). test-design 스킬 열고 devkit:tester, 범위 `2f68e03..93cbd18`, 앞 회차 docs/features/running/trading-api-money-state/review/panel.md·rereview-1.md. 2회차 엣지 원본은 이전 세션 scratchpad(…/3b5bb4a2-…/scratchpad/qa-a1-r2/…/QaEdgeR2Test.kt) — 사라졌으면 rereview-1.md 표로 R01~R11 엣지 재작성. 출력: `## 지난 ID 판정`(R2-N1~R2-N4, 고침/안 고침/수용) + `## 이번 수정이 만든 것` 표, 근거 조항은 rules/ 조항 ID. review/rereview-2.md 로 저장 → `review-verdict.js rereview-2.md --previous panel.md --previous rereview-1.md`. 이 브랜치 마지막 리뷰 회차(상한 3) — 섬김: GL1
- 통과하면 PR #53 본문 «3회차 진행 중» 줄을 결과로 바꾸고 CI·pr-head-sync 확인 → 사람 머지 팝업(head worktree 미커밋은 docs/proposals/ 로컬 원장뿐이면 DEVKIT_ALLOW_DIRTY_HEAD=1) — git-conventions — 섬김: GL1
- A1 머지 뒤: O5(LOCAL 매도 대금 미입금) PR — 최신 main 새 worktree, bugfix TDD. 원인 확인됨: `PositionRepository.applySellExecutionAtomically` 의 `@Modifying(clearAutomatically = true)` 가 앞서 불러온 계좌를 분리시켜 `account.receiveSellProceeds` 가 저장 안 됨(Testcontainers 재조회로 예수금 증가분 0 재현). 사람 결정 «A1 바로 다음 PR»(A2 앞) — 섬김: GL1
- 그다음 A2(취소 해제 #253) → A3(KIS 사용자 취소 501) → A4(멱등 409) → A5(수수료 건별 원 미만 절사) → A6(점검 쿼리) — development-plan.md §5 — 섬김: GL1
- 시간 처리 레포 예외 조항(rules/ 에 Instant UTC 근거와 함께) — 규칙 커밋 게이트(-rN 증거) — 섬김: GL2
- 진행(네 번째 세션): PR #52 머지(main e510634). A갈래 계획 사람 승인(DEC-01~08). A1: 1dd52a5 빨강 3건 → 474e066 고침 → 1회차 panel.md(막음 P-01~P-03 소수 수량 반올림 회귀) → 50f382d 메모리 반올림 제거 → 2회차 rereview-1.md(막음 R2-N1~R2-N4) → 13f1187 돈 열 numeric(20,4)→numeric(28,12)·정산 반올림 제거, db40348 KIS 통지 경계 포획·계좌번호 마스킹. 전체 게이트 BUILD SUCCESSFUL. PR #53 열림. 설명 HTML 은 그 worktree 의 docs/html/design 아래 trading-api-money-state-a.html, 계획은 그 worktree 의 docs/features/running/trading-api-money-state 아래 development-plan.md. 완료 기준 3건 progress.md(대기), done-ask not-yet
- 결정(네 번째 세션): 돈 흐름 중간 반올림 금지(사람 «돈은 반올림같은거하면안되는데?») — 체결·누적 금액은 수량×체결가 그대로, 평균가만 표시용 4자리. 수수료 원 미만 = 체결 건별 절사(잠정, 근거 삼성증권 안내·국고금 관리법 제47조②, KIS 미확인). 멱등 키 다른 요청 409·본문 전부 비교. KIS 사용자 취소 501(B 전까지), #17 은 B 첫 PR. ddl-auto: create 는 로컬 개발 전용(Flyway 는 TODO). 원장 저장 합침은 동결 저장소가 메서드별 호출 개수를 세서 불가피(리뷰 정당 판정), 사라진 위반 줄은 사람 승인 뒤 손으로 한 줄 삭제
- 함정(네 번째 세션): review-verdict 재리뷰는 지난 ID 를 `## 지난 ID 판정` 별도 표로, 출처 값은 «이 변경/이번 수정/기존/범위 밖» 글자 그대로, label: 은 devkit vocab.json 에 있는 것만. 커밋과 gh pr create 를 한 명령에 묶으면 done-ask-gate 가 커밋 전 상태를 봄. gradle 을 하위 폴더 cwd 에서 돌리면 그 자리에 docs/proposals/ 로컬 원장이 생김 — 커밋 금지. 이 인계문서는 repo-rules-spring-ddd worktree 에 있어 다른 worktree 에 묶인 세션은 session-scope allow-once 를 사람 답 뒤 받아야 편집됨

**(이전 상태 기록)**
- PR #52 머지 여부를 사람에게 묻고(문서만·리뷰 선택) → 최신 main 에서 새 worktree 를 만들어 A 갈래(돈·상태 결함) 리팩터링 계획을 tech-planning 으로 세워 사람 승인 → 작은 PR 로 bugfix TDD. 입력은 docs/audits/latest/files.md 와 `quality-audit.js show docs/audits/latest <파일>` (재감사 금지). A 갈래 대상: ExecutionProcessor.kt:114 S6, OrderCommandService.kt:49·238 I3, OrderQueryService.kt:25 Q5 — devkit:tech-planner → devkit:maker — 섬김: GL1
- 시간 처리 레포 예외 조항(rules/ 에 Instant UTC 근거와 함께) — 규칙 커밋 게이트(-rN 증거) — 섬김: GL2
- (2026-11-15 세 번째 세션 끝 상태) 전수 감사 끝: wf_4fefc0e2-88b(84 에이전트 오류 0, 약 63분), merge 42/42, 발견 646(높음 114·중간 276·낮음 256), 커버리지 545/545. 보고서 docs/audits/2026-11-15-quality-audit.md, latest/, findings 646건 → 커밋 bb93c07, PR #52 열림. 기준 충돌 14건 중 10건은 PTB1 CRUD 예외(#50 머지로 사라짐). 사람 결정: 리팩터링 순서 A 돈·상태 결함 → B 트랜잭션 안 외부 호출(X3 7건) → C 포트 도입(L1 26건, PTB8) → D 도메인·영속 분리(D1 29건, PTB1), 시간 처리는 «레포 예외로 둠». stash 03d2b6b 삭제함(사람 승인)
- (끝남) PR #50 blocker C2-1 수정 — worktree /Users/dongwoo/Desktop/paper-trading/.worktrees/repo-rules-clean-arch-ptb1(head d5665fa)에서 devkit:maker 로, 회귀 시험 먼저(src/main application 임시 @Async → ArchitectureRulesTest 빨강) → 두 규칙을 ArchitectureRulesTest 에 @ArchTest 등록(동결 없이, 메서드 규칙 allowEmptyShould(true)) → C2-2 는 C-4 구절 빼기(추천, 사람 확인) → C2-3 주석 명사형. 리뷰 원문: /private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/d87fd4a6-305d-4c45-879f-549b011694dd/scratchpad/reviews/pr50/{code-review.md,rereview-1.md} — devkit:bugfix 또는 maker — 섬김: GL2
- PR #50 마무리: 푸시 → 3회차 재리뷰(code-review 스킬, 범위 = 수정 커밋만, 마지막 리뷰어 자리) + CI → pr-head-sync → 사람 머지 팝업 → paper-trading-a0 에 SendMessage(PR 번호·main 머지 커밋) — git-conventions — 섬김: GL2
- 전수 감사: quality-audit 스킬 열고 Workflow 도구로 실행(사람 opt-in 받음). 스크립트 골격 — args = scope.json instances 의 {id, agent: devkit:<dept>-auditor, out} 42개; 워커 4개 큐; 인스턴스마다 agent(auditPrompt, {agentType}) — 감사자가 scope.json 에서 자기 id 항목을 읽고 렌즈 파일·manifest(ran 행은 재실행 금지, per-target 만)·README JSON 계약으로 JSON 하나 반환 → general-purpose effort low 가 그 JSON 을 run/<out> 에 그대로 Write → 검증 agent 가 node JSON.parse 로 covered·findings 수 확인(schema). 반환은 {id, ok} 요약만. 끝나면 merge → report — 섬김: GL1

## 5. 주의·함정
- 맥 부하 게이트: 1분 부하 > 36 이면 서브에이전트가 막힌다. concurrency-budget.js wait --weight 1 --reserve 를 백그라운드로 걸고 알림 뒤 띄운다.
- 규칙 커밋 게이트: rules/ 를 바꾸는 커밋은 새 차수 증거 문서(-rN)와 그 마커 줄, «공식 근거 대조» 절이 필요하고, 커밋 본문에 의도·기존·변경 줄이 없으면 거절된다.
- 동결 파일은 지우면 커밋 게이트가 «시험 삭제»로 막는다 — 같은 이름에 덮어쓴다. 동결 갱신은 로컬에서 -Darchunit.freeze.store.default.allowStoreUpdate=true(·Creation) 로만, diff 리뷰 필수.
- ktlint 플러그인이 로컬에서 직전 결과를 재사용해 지운 파일로 실패할 수 있음 → --rerun-tasks.
- maker 가 숫자를 세다 셸 리디렉션으로 backend/.../api 아래 빈 파일(app·infra·pres·common:)을 만든 적이 있다(지움). maker 끝나면 git status 로 확인.
- GitHub PR API 의 head.sha 가 푸시 직후 몇 분 늦게 바뀐다 — 머지 전 pr-head-sync 로 다시 확인.
- 이 worktree 의 docs/features/running/trading-web-visual-redesign/progress.md 는 devkit progress-board 가 자동으로 다시 쓴다. 커밋하지 말 것. 옛 사본 stash «repo-rules-spring-ddd-autoprogress-20261115» 가 남아 있음(삭제는 사람 승인).
- devkit 도구 다수(feature-init, concern-names, rule-pointer, rule-change-gate)는 스킬 소유라 해당 스킬을 열고 skill-session open 뒤 실행해야 한다. worktree 는 git worktree add 로 직접 만들었다.
- 리뷰 회차 파일이 옛 형식(출처·회귀 열 없음)이면 review-verdict 가 «판독 불가»로 판정을 안 한다 — 리뷰어 위임문에 findings 표 열 `| ID | file:line | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 |` 와 «지난 ID 판정은 고침/안 고침/수용 중 하나만»을 꼭 적는다. 재리뷰는 --previous 로 앞 회차를 순서대로.
- 머지 게이트 pr-merge-head-gate 는 head worktree 미커밋(progress.md·인계문서)으로 막는다 — 브랜치 내용이 아니면 DEVKIT_ALLOW_DIRTY_HEAD=1 을 붙여 1회 허용(이유를 응답에 적기).
- maker 가 ktlintFormat 을 돌리면 의도 밖 213파일이 바뀐다 — 위임문에 «ktlintFormat 금지, git stash 금지»를 적는다(공용 stash 오염 실사고 2026-11-15).
- tester 는 쓰기 범위 게이트로 src/test·src/main 에 못 쓴다 — 엣지 실험은 레포 밖 사본에서(이번 QA 사본: scratchpad/qa-pr50-copy).
- 서브에이전트 착수 게이트(code-reviewer·tester·maker)는 «스킬 소유» — code-review·test-design·bugfix 등 해당 스킬을 연 뒤 띄운다. general-purpose 는 description 에 `devkit:route-checked <이유>`.
- 로컬 번들 ~/.devkit/handoffs/devkit/financial-integrity-eda-followup-2026-11-15/ 는 제출하지 말 것(#2471 에 합침). ~/.devkit/handoffs/devkit/eda-events-rule-aggregate-id-ref-2026-11-15/ 는 #2471 브랜치와 같은 내용으로 동기화돼 있음.

## 6. 관련 파일·경로
- worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/repo-rules-spring-ddd (chore/repo-rules-spring-ddd, PR #48)
- worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-arch-guard (chore/trading-api-arch-guard, PR #49)
- rules/backend-api.md, rules/data-access.md, rules/async-external.md, rules/failure-handling.md, rules/tests.md
- backend/trading-api/src/test/kotlin/com/papertrading/api/architecture/ArchitectureRulesTest.kt, src/test/resources/archunit.properties, archunit_store/, config/ktlint/baseline.xml, config/detekt/baseline.xml, backend/trading-api/.editorconfig, .github/workflows/full-test.yml (PR #49)
- devkit 제안 임시 클론: /private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/a8d8fc02-4708-42ca-9022-b9f22970074a/scratchpad/devkit-2471 (세션 끝나면 사라질 수 있음 — 다시 clone)
- 등록 공고: ~/career-log/jds/
- worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/repo-rules-clean-arch-ptb1 (chore/repo-rules-clean-arch-ptb1, PR #50)
- worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/trading-api-quality-audit (chore/trading-api-quality-audit, 감사 run 폴더 docs/audits/runs/2026-11-15-0500/)
- worktree: /Users/dongwoo/Desktop/paper-trading/.worktrees/qa-pr50 (detached, QA 끝 — 지워도 됨)
- 리뷰 회차 파일: /private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/d87fd4a6-305d-4c45-879f-549b011694dd/scratchpad/reviews/{pr48,pr49,pr50}/

## 7. 검증 상태
- PR #49 e6a2695 CI: trading-api·collector-api·trading-web 6작업 success. 77e770e CI 는 미확인
- PR #49 77e770e 로컬(maker): 아키텍처 시험 13개 통과, ktlintCheck --rerun-tasks·detekt·verifyLintBaselinesNotGrown 통과, B1 잠금(규칙 문구 변경 시 StoreUpdateFailedException) 확인, 새 규칙 7개 빨간불 확인. 전체 스위트는 로컬 미실행
- PR #48 bfcb0aa: rule-change-gate 통과(지운 줄 14개 전부 잔존 판정), rule-pointer --list 로 Kotlin 파일 네 규칙 지목 확인. 재리뷰 미실행
- PR #48 rule-merge-scope: exit 2(예외·허용 문구) → 사람 머지
- devkit #2471 번들 검사: 통과(해시 a7f971542f32deea), 원격 head ce5482d
- (2026-11-15 이어받은 세션) main 655a4f1(#48)·9d3d57b(#49) 머지 전 CI 6작업 전부 success, pr-head-sync 일치
- PR #50 76938ce CI 12작업 success. d5665fa 로컬(maker): ArchitectureRulesTest 13·ApplicationLayerRulesTest 6 통과, ktlintCheck·detekt·verifyLintBaselinesNotGrown 통과, archunit_store diff = stored.rules 2줄. 단 C2-1 때문에 본 분석은 @Async 위반을 못 잡음(QA: src/main 임시 위반에도 13건 통과, @Scheduled 대조는 빨강). d5665fa CI 미확인
- 감사 run 폴더: merge 스키마 확인(인스턴스 0/42, 누락만), manifest pending 0
