# 세션 인계 — trading-web 전면 재제작: shadcn 선택, 기획 착수 전 인계

> devkit v0.95.0 · 작성 2026-11-15 · 상태: open
> 🧠 대화 컨텍스트가 살아있는 동안 *메인 세션이 직접* 채운다. **자동 주입되는 내용(CLAUDE.md·rules·훅 주입·메모리)과 파일로 이미 남은 내용은 넣지 않는다** — 다음 세션도 자동으로 받거나 읽을 수 있다. *대화에만 있는* 정보가 우선. 모르면 추측으로 메우지 말고 "미상" + ASK([ask-and-fallback]).
> 📎 **이 일을 구속하는 설계·제안·결정 문서는 주입되지 않는다 — 주입되지 않는 근거 문서는 0절에 가리킨다.** 파일에 있다고 읽히는 게 아니다. 가리키지 않으면 그 조건이 할 일 목록에서 조용히 빠진다.
> 📌 **상태는 3단계** — `open`(대기: 아무도 안 집음) → `in-use(시각 · 세션id)`(어느 세션이 이어받아 진행 중 — 다른 세션은 이 문서를 집지 않는다) → `done(날짜)`(남은 일 전부 끝 → `docs/archive/sessions/` 로 이관). 표시는 손으로 고치지 말고 `session-handoff.js` 의 `take`·`release`·`done` 으로 바꾼다(마커 문법이 곧 잠금이다).

## 0. 근거 문서
- README.md — 구속: 화면 내용은 README의 기능을 기준으로 한다. worktree 판은 2026-11-15 개정됨(로드맵 0~6·마지막 단계, 키움 제거) — 처분: 넘김(§4)
- .worktrees/ds-lab/docs/reference/frontend-inventory.md — 구속: 기존 프런트엔드의 «무엇이 있었나» 목록(라우트 11개, 불확실 15건은 6장) — 처분: 넘김(§4)
- .worktrees/ds-lab/design-lab/_shared/SPEC.md — 구속: 12개 화면·4그룹 내비의 정보 구조 사양(v2, SHARED_VERSION=2) — 처분: 넘김(§4)
- docs/features/running/trading-web-visual-redesign/development-plan.md — 구속: 옛 7~13단계는 이번 재제작으로 대체(사용자 확정 2026-11-15), 문서 보존·PR #41 유지 — 처분: 끝(4697501, 옛 state 에 대체 표기)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/product-replan-draft.md — 구속: 제품 재기획 확정본(2026-11-15), 단계 0~6·마지막 실주문 — 처분: 끝(d41db8a)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/feature-spec.md — 구속: 0·1단계 화면 명세, 2026-11-15 승인. 다음은 tech-planning — 처분: 넘김(§4)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/screen-spec-v3.md — 구속: 단계별 화면 지도, 0·1단계 화면 7개 상세, 2026-11-15 승인 — 처분: 넘김(§4)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/open-questions.md — 구속: 고위험 ASK 0건. FLAG-08 닫힘, FLAG-16~21 확정, 10 은 5단계로 미룸 — 처분: 넘김(§4)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/development-plan.md — 구속: 0·1단계 구현 계획(설계 승인 2026-11-15), DEC-01 삭제 실행은 착수 직전 사람 재확인, 금액은 lossless 파싱으로 원문 보존 — 처분: 넘김(§4)
- .worktrees/trading-web-shadcn-rebuild/docs/features/running/trading-web-shadcn-rebuild/inputs/user-design-notes-2026-11-15.md — 구속: 사용자 설계 메모 원문(도메인 6개, 분석 에이전트군, 단계 구상) — 처분: 넘김(§4)

- .worktrees/trading-web-shadcn-rebuild/docs/proposals/final-check-notest-frontend-dddb0f/ — 구속: 없음, 도구가 남긴 미추적 제안 번들로 이 기능을 구속하지 않음 — 처분: 구속 없음(처분 미정 부산물, §2 남음에서 사람 확인)

## 1. 목표 (무엇을 만들고 있었나)
- GL1: trading-web 프런트엔드를 처음부터 새로 만든다 — 사람 «처음부터 새로 만들어야할거같아» (2026-11-14)
- GL2: 디자인 시스템은 shadcn/ui로 간다 — 사람 «shadcn으로 진행 (추천)» (2026-11-15)
- GL3: 화면 내용은 README의 기능을 근거로 전문적으로 채운다 — 사람 «README.md에 잇잖아 어떤 기능들어가는지» (2026-11-15)
- GL4: 지금 우선순위는 모의투자와 퀀트 자동매매다 — 사람 «지금 일단 모의투자 + 퀀트 자동 트레이딩 이거든» (2026-11-14)
- GL5: 화면보다 paper-trading 제품 기능·설계를 먼저 다시 채운다 — 사람 «지금 paper-trading에 대해서 새롭게 리팩터링이 필요할거같아 이거먼저 좀 처리해야할듯?» (2026-11-15)
- GL6: 백엔드는 나중, 프런트는 기존 trading-web 을 제거하고 제자리에 새로 만든다 — 사람 «백엔드는 일단 나중에 할거야» «trading-web 기존에만들어진거 제거하고 거기에 새롭게 만들어» (2026-11-15)
- GL7: 주문이 실패로 보였는데 실제로는 서버에 접수되는 일은 절대 없어야 한다 — 사람 «주문이 실패했는데도 실제로는 서버에 접수되는 그런건 안되지 절대» (2026-11-15)
- GL8: 중복 주문은 절대 안 된다, 멱등성·정합성은 필수 — 사람 «절대 중복안된다 멱등성 정합성은 필수야 그래서 요청해씅ㄹ떄 또 똑같이 주문이되면아노딘다» (2026-11-15). 백엔드 구멍 2건(동시 같은 키 500, 같은 키·다른 본문 미거절 — findings 기록)을 GL6(백엔드 나중)과 별개로 지금 고칠지 다음 세션에서 사람에게 물을 것

사용자는 기존 화면의 패딩·크기가 다 깨져 있고 후보 시스템끼리 차이도 안 보여서, 기존 디자인(토큰·스타일·컴포넌트)을 참고하지 않고 처음부터 다시 만들기로 했다. 이를 위해 4개 디자인 시스템(shadcn, Astryx, Ant Design, Mantine)을 같은 내용·다른 디자인으로 비교했고, 사용자가 «내 마음대로 바꾸는 자유도»를 이유로 shadcn을 골랐다. 마음대로 바꾸고 싶다는 점이 선택의 핵심이다. 토스 같은 예쁘고 간결한 느낌을 원하고, Tailwind 기반이어야 한다.

## 2. 진행 상태 (기억 아닌 파일·git 대조 후 기록)
- **완료:**
  - 후보 4개의 12개 화면 프로토타입이 `.worktrees/ds-lab/design-lab/{shadcn,astryx,antd,mantine}`에 있다. 각 에이전트가 build·lint 통과를 보고했다(이 세션이 직접 재실행하지는 못함). shadcn 서버 5181이 200 응답하는 것은 직접 확인했다.
  - 기존 프런트엔드 화면·기능 목록 문서(246줄)와 공통 사양 v2(SPEC.md, data.ts, format.ts)를 만들었다. 공통 데이터는 네 후보가 바이트 동일하게 복사해 쓴다(에이전트가 cmp로 확인했다고 보고).
  - 폐기하기로 한 이전 시험 worktree 4개와 `exp/ds-*` 브랜치 4개를 삭제했다. 삭제 전에 커밋 0건·변경은 시험 구현뿐임을 확인했다. `git worktree list`로 `ds-lab`만 남은 것을 직접 확인했다.
  - (2026-11-15 이어받은 세션) worktree `.worktrees/trading-web-shadcn-rebuild`(브랜치 `feature/trading-web-shadcn-rebuild`, 원격 main 기준)를 만들고 feature-spec·open-questions·state·TODO 항목·inputs 3건·product-replan-draft 를 썼다. 모두 미커밋이다.
  - 사용자 결정: 옛 리디자인 대체, 기존 trading-web 제거 후 제자리 재작성, 백엔드는 나중, 재기획 먼저, 재기획은 초안 작성 후 사용자 수정.
  - 제품 재기획 확정(`product-replan-draft.md`): 단계 0 토스·KIS 계정 연동(조회·시세만) → 1 원장 확정 → 2 이때 샀으면·백테스트 → 3 전략·위험 성향 → 4 분석 에이전트(뉴스·공시, 차트·수급 품질 개선) → 5 AI 전략 → 6 확장 → 마지막 실주문. 키움 제거.
  - worktree 의 루트 `README.md` 를 개정안으로 교체했다(미커밋, `git diff --stat`: 75 추가·611 삭제).
  - (2026-11-15 두 번째 이어받기) `screen-spec-v3.md` 작성(0·1단계 화면 7개 + 공통 셸 상세, 2단계 이후는 목록만), feature-spec·open-questions·state 갱신. 사용자가 v3 와 FLAG-03(운영자 이름)·04(금액은 서버만)·11(인증 정보 화면 입력 안 받음)·12(1단계 차트 없음)·13(주문 메모 넣음)을 추천안대로 승인. 결정은 open-questions·state 변경 이력에 기록. 모두 미커밋.
  - (2026-11-15 세 번째 이어받기) 옛 visual-redesign state 에 대체 표기. feature-planning 점검으로 명세 표기 정리와 FLAG-14(초기 상태)·15(대사 확인 처리자) 추가, doc-quality 46→100. 기획 승인 흔적 기록(`planning-approval.md`, 사용자 승인 코드 2회). 커밋 `d41db8a`(재기획·명세·README·TODO), `4697501`(옛 기능 대체 표기). 푸시 안 함.
  - (같은 세션) tech-planning 완료: `development-plan.md`. FLAG-08 대조로 호가 10단계·체결 틱·정정·메모·예상 금액·앱 알림·토큰 상태·계좌 단위 체결 목록 API 없음 확인. 사용자가 DEC-02~09 모두 추천안 선택(기간 수익률·계좌 체결 목록 제외, 원장 대사는 KIS 불일치 목록 축소, 토스 카드 숨김, 차트 좌표만 숫자 변환 예외, KPI 기준일 표시, CI build·lint 추가, UI_GUIDE.md 같은 경로 새로 씀). 명세 반영, 기획 재승인(코드 K4DL), 로드맵 7단계, 설계 승인(코드 JZHQ). 커밋 `6cb5de4`(계획), `c0e18a6`(로드맵·step-1 골조).
  - (2026-11-15 네 번째 이어받기) DEC-01 삭제 재확인 승인 → step-1 교체 골격 `8e5bd7c`(사용자 승인으로 `--no-verify`, 시험 약화 게이트 결함 때문), 버그 기록 `5163a1e`, origin/main 병합 `8aba884`(PR #48·#49 포함), step-2 경계 계층 `7b906ed`·`52331d6`, 리뷰 패널(22건, 막음 P9) → P9 수정 `e8bacfe`, 리뷰 기록 `eed648f`. 시험 255개 통과(build·lint 포함). devkit 제안 PR BiocomKR/devkit#2483(시험 약화 게이트) 제출. 푸시 안 함.
  - (같은 세션) P9 재리뷰 «고침»(판정 가능) → PR #51 생성·CI 6/6 초록(Node 20 포함, P4 `cn@0.5.2` 문제 없음) → main 머지 `b3d9d66`(사용자 지시). 머지 게이트가 재리뷰 판정을 못 읽어 사용자 승인으로 `DEVKIT_MERGE_OPEN_BLOCKER_OK=1`·`DEVKIT_ALLOW_DIRTY_HEAD=1` 사용, findings 에 마찰 기록. 기능은 사용자 답 «진행 중» → running 유지. 완료 기준 표(progress.md, 11건 대기) 확정.
  - (2026-11-15 다섯 번째 이어받기) origin/main 병합 `9d23dfd`(PR #50 반영). step-3 공통 셸 구현(maker) → 변경분 합동 리뷰(review/panel.md, 21건·막는 지적 0) → should-fix T1~T9 수정(사용자 결정: 수집 점은 connectionStatus, 데이터 기준 시각은 화면 데이터만, «끊김»에 «재연결 시도 중») → 커밋 `fc584f2`(셸·가림), `046b780`(리뷰 기록). build·lint 0, 31개 파일 414 통과(메인 세션 재실행). 리뷰 P5 반영 완료. 푸시 안 함.
  - (2026-11-15 여섯 번째 이어받기) step-4 원장 화면 구현(maker, 미커밋) → 메인 직접 재실행 build 0·lint 0·48개 파일 604 통과. 사람 결정으로 일별 잔고 «미실현 손익»·«누적 수익률» 카드 제거(서버 뜻이 총자산 − 예수금, v3 §5-2·§11 갱신, 시험 Red→Green). 합동 리뷰 + 멱등성 렌즈 → `review/panel.md`(L1~L31, 판정 불가: 막음 L1 멱등키·L2 종목 선택, 후속 29건 findings 기록), 원본 `review/{code-review,spec-review,qa-step4,idempotency}.md`. 사람 결정 전부 `steps/step-4.md` §8 에 기록(종목 = 국내·해외 탭 + 전체 목록 + 검색 좁히기, 자릿수 = 서버 열(수량 소수 8·가격 4), L1 = «접수 확인 중» + 같은 키 자동 재전송으로 확정, 빠진 영역 L15~L18 이번 회차, 폴링 실패 = 표 유지 + 오류 줄). findings 3건(백엔드 멱등 본문 비교, 일별 잔고 pnl 뜻, collector V15 중복). 세션 묶임을 이 세션으로 옮김(기능·작업트리).
  - (2026-11-15 일곱 번째 이어받기) step-4 수정 회차 1(L1·L2·L9·L13↔L14·L15~L18) → 정합 재리뷰 1회차 불가(막음 R2-01: 모름 뒤 재전송 4xx 를 실패로 확정) → 회차 2(«접수 여부 확인 필요» 출구, EDGE-01 문서, 부하 시간 초과 시험 15초) → 재리뷰 2회차 가능(막음 0, 후속 R3-01~04) → 커밋 직전 AE21 지적(확정 처리 결함을 재전송하던 catch) 고침 → 커밋 `288a645`(기능, 109파일), `7ce7b31`(리뷰 기록·findings). 메인 직접: build 0 · lint 0 · Node 20 764 · Node 26 765 통과. 푸시 안 함. 사람 결정: 백엔드 멱등 구멍 2건은 나중 백엔드 단계(FLAG-25), 해외 종목은 카탈로그에 거래소가 없어 «선택 불가» 그대로·거래소 정보는 별도 작업(FLAG-23), 해외 보유 종목의 포지션 «주문» 이동은 허용, 시험 짝 면제 주석 1줄(order-page.tsx), 리뷰어 상한 «한 회차 더» 1회.
  - (2026-11-15 여덟 번째 이어받기) origin/main 병합 `ac212c8`(PR #52 감사 문서). step-5 계획(사람 결정: 포트폴리오 «총 손익»·홈 «누적 손익» 빼고 API 대기) → maker 구현 → 리뷰 패널(코드·QA·시험 품질 렌즈, `review/step-5/panel.md`, 판정 가능·막음 0·후속 34, 명세 정합 자리는 브랜치 리뷰어 상한으로 빠짐) → 수정 회차 1(정확성 P01·P02·P03·P05·P07, 시험 P04·P10~P15, P06 경고. 사람 결정: 세금 상태 = 초안/확정 + 요청 상태, 확정 재계산 경고, 올해 재계산 = 안내 뒤 force=true·UTC 판정) → 커밋 `07ebf2b`(기능)·`af92eaf`(리뷰 기록·findings 21건+마찰 1건). 이어서 사용자 요청으로 Node 20 → 26 `347043e`(`.nvmrc` 단일 출처, CI `node-version-file`, engines >=26). 메인 직접: build 0 · lint 0 · 958 통과(Node 26·TZ=UTC·Node 20.19.0, Node 상향 뒤 Node 26 재확인). 푸시 안 함.
  - (2026-11-16 아홉 번째 이어받기) step-6 0단계 화면(브로커 연동, 수집 현황·구독 관리): 계획 `steps/step-6.md` → maker 구현 → 리뷰 패널 4자리(코드·명세 정합·QA·시험 품질, `review/step-6/panel.md`, 막음 P08·P03) → 수정 회차 1 → 재리뷰 1(P08·P03 고침, 새 막음 R1-C1) → 수정 회차 2 → 재리뷰 2(R1-C1 고침, 새 막음 R2-C1, 회차 상한) → 사람 결정 «일부만 머지» → 커밋 게이트 AE21(catch 를 ApiError 로 좁힘) → 커밋 `edf7d25`(기능 71파일)·`c1f24d2`(리뷰 기록·findings 36건). 사람 결정은 step-6.md §8 11~20행(KIS 는 ws/subscriptions 만·paper 우선, REST 관찰 목록 제외, 일봉 구간 서버 기본값, 끊김 = 한 모드라도, 카탈로그 시장 필터 서버로·500건 안내, 일봉 502·504 «결과 확인 필요», 화면 확인 step-7). 도구 부산물 docs/proposals 2곳은 사람 결정으로 삭제. 푸시 안 함.
  - (2026-11-16 열 번째 이어받기) 기능 점유를 이 세션으로 옮김(사람 승인). R2-C1 고침(maker, 알림 영역 최대 높이·세로 스크롤·아래 원점, 감싸개 하나로 순서 유지) → 사람 «한 회차 더» → 재리뷰 3회차 `rereview-3.md`: R2-C1 고침, 새 R3-C1~C3(nit, R3-C2 그림자 잘림이 회귀 «예»로 막음) → 사람 «일부만 머지» → 커밋 `379f651`(build 0 · eslint 0 · 1222 통과, 1건은 무관한 positions.test 부하 시간 초과·단독 15 통과). step-7 계획 `steps/step-7.md` 작성, v3 §11 9행 대조(키워드 검색 기준 렌더되는 뺀 영역 0, §6-1). 사람 결정: 백엔드가 꺼져 화면 확인은 다음 세션, 리뷰·QA 게이트는 «안 함, R3 고침 뒤 재리뷰»(화면 확인 미룸 사유 기록). R3-C1~C3 고침(maker, 미커밋: 시험 10/10 · 묶음 42/42 · build·eslint 0) → 사람 «한 회차 더»(4회차 몫, 아직 리뷰어 못 띄움). 프런트 개발 서버 5173 띄워 둠(사용자 요청). 사용자 질문 «화면이 왜 7개뿐인가» → 0·1단계 범위라 2~5단계 화면은 단계별로 다시 들어온다고 답함.
  - (같은 세션 이어서) 재리뷰 4회차 `rereview-4.md`: R3-C2 고침, 판정 «가능 — 막음 0 · 미해결 0 · 후속 2»(R4-C1 `-bottom-2` 스크롤 막대 8px 화면 밖, R4-C2 알림 둘레 여백 띠가 뒤 화면 클릭을 막음). 시험 약화 게이트가 최대 높이 단언 변경(`100dvh-2rem`→`100dvh-0.5rem`)을 막아 사람 승인으로 `devkit:test-change` 주석. 커밋 `af1bd4d`(build 0 · eslint 0 · 1226 통과, positions.test 접근성 시험 부하 시간 초과 1건 반복 → findings 기록). step-6 열린 막음 0. 푸시 안 함.
- **진행 중:** 없음. step-7 은 사람 화면 확인만 남음(백엔드 기동 필요).
- **남음:**
  - 후속 후보는 findings 원장에 있음(step-1·2 P1·P2 등, step-3 nit T10~T21, 커밋 마찰 2건 `ff368d4adbd1`).
  - step-4 원장 화면부터 7단계까지. step-4 착수 시 `useAccountQuery` 영구 pending(계좌 없음) 처리 필요(panel.md «넘길 사항»).
  - react-router 8 로 올리려면 CI Node 상향이 먼저(사람 결정, 지금은 7.18.5).
  - `tech-plan-approval.md` 미커밋: 사용자가 직접 커밋하기로 함(2026-11-15). worktree 에서 `git add` 후 커밋.
  - `.claude/stack-profile.json` 에 `"qaNumber": "off"` 줄: 사용자 답 off, 도구 편집이 막혀 사람이 편집기로 넣어야 함.
  - (2026-11-15 여덟 번째) 도구 부산물 `docs/proposals/` 3곳(collector 소스·review·review/step-5, 각 `.gitignore`+`decided.json`)은 사람 결정으로 삭제함. worktree 미추적 `docs/proposals/final-check-notest-frontend-dddb0f/`(why·diff·provenance)는 처분 미정, 내용 확인 뒤 사람에게 물을 것. 앞서 `planning-approval.md` 는 폴더째 `git add` 한 커밋(`d41db8a`, `6cb5de4`)에 함께 들어갔다(훅 의도와 맞는지 사람 확인 필요).
  - (2026-11-15 여섯 번째 이어받기) 규칙 정리 착수 후 멈춤: 사용자 결정 «devkit 릴리즈(v0.96.0) 뒤에 이사, 릴리즈는 사용자가 직접 하고 알려줌». 이유는 devkit main 의 미릴리즈 변경 95건 중 이사 검사를 바꾸는 것(devkit:scope 머리말, 스냅숏 판 3 머리 표지 검사, 괄호 이유 읽기)이 있어서. 지금까지: worktree `.worktrees/repo-rules-migration`(브랜치 `chore/repo-rules-migration`, e510634, 커밋 0) · 스냅숏 `~/.devkit/rule-migrations/paper-trading/2026-11-15/`(판 2, 이 worktree 에 이사 게이트 표시 있음) · 작업 폴더 `~/.devkit/rule-migrations/paper-trading/work/`(ledger-del.jsonl 21,392행, promote-del.md 살릴 규칙 8묶음 64줄·devkit 제안 2건, 분류 B 결과 ledger-keep·questions-keep·rules-draft·moves). 사용자 결정: 삭제 범위 = docs/phase·docs/done·.claude/_disabled·.codex·docs/harness_analysis·docs/before·docs/state.md·docs/TODO-DONE.md(422개), 방식 = 줄마다 삭제 행, requirements*.txt 7개 제외. 재개 순서: devkit 업데이트 → `rule-migration.js abort`(사람 확인) → 같은 제외로 새 스냅숏 → 작업 폴더 판정을 새 id 에 다시 맞춤(줄 id 는 내용 해시라 대부분 재사용 예상, 확인 필요) → P4·P7·P8·B 질문 한 판. 하위 폴더 CLAUDE.md 6개 수정은 dirty-harness 게이트상 같은 커밋에 docs/proposals/ 번들이 필요(도구 주석, 사람 결정 2026-10-30).
  - 규칙 정리(사용자 요청 2026-11-15): 루트·하위 CLAUDE.md·CODEX.md 12개를 rules/·AGENTS.md 로 옮기고, 옛 하네스 기록(docs/phase 117, docs/done 239, .claude/_disabled 23, .codex 30 등)은 규칙만 추린 뒤 삭제(사용자 선택). rule-migration 스킬로, 별도 브랜치에서. PR #48 은 머지됨(655a4f1). 선행 조건이던 후속 PR #50(`chore/repo-rules-clean-arch-ptb1`)은 main 에 머지됨(1ce2477, 2026-11-15 paper-trading-db 알림) → 이제 착수 가능. 새 `frontend/trading-web/CLAUDE.md`(미커밋, 하네스 게이트로 미룸)도 이때 반영.
  - 토스 연동은 다른 세션 몫(사용자 «다른 세션에서 아마 토스연동 하고있을건데»). 이 기능에서 가져오지 않는다.
  - 브랜치 푸시·PR(사용자 지시 시).
  - 후보 3개 폴더(`design-lab/antd`, `astryx`, `mantine`) 보존 또는 삭제 결정, `ds-lab` worktree 처분(미커밋 상태), shadcn 서버(5181) 종료.
  - 별건: 훅 오발동 정리 제안(§3, §5 참조). 제안 번들은 아직 쓰지 못했다.

## 3. 핵심 결정과 이유
- shadcn 선택(사용자 확정): 소스를 직접 고칠 수 있어 자유도가 가장 높고, 현재 스택(Tailwind 4, Base UI)과 같아 전환 비용이 작으며, 초기 JS가 가장 작다(gzip 약 128KB). 2순위는 Mantine(기본이 완성돼 보이나 모양을 크게 바꾸기 어렵다). Ant Design은 표·승인 흐름이 강하나 토스와 거리가 멀고 번들이 크다. Astryx는 베타이고 우회가 많았다.
- 기존 `frontend/trading-web`의 디자인(토큰·스타일·컴포넌트)은 새 화면 제작에 참고하거나 가져오지 않는다 — 사용자의 절대 지시다. 기능 목록만 위 문서에서 가져온다.
- 비교용 규칙의 변화: 처음엔 «기본 테마만, 커스텀 금지»였으나, 후보가 비슷해 구별이 안 된다는 지적으로 «각 시스템의 고유 요소를 살리되 내용은 완전히 같게»로 바꿨다.
- 화면 12개, 내비 4그룹: 개요(홈·계좌·포지션·포트폴리오), 트레이딩(주문창·거래 내역), 전략(전략 관리·전략 비교·AI 전략 연구·사건 분석), 분석(차트·백테스트 리포트·시장 데이터 수집 현황). 거래 일지는 README에 없어 제외했다.
- AI는 주문을 직접 실행하지 않고 승인된 전략만 운영된다는 README 원칙이 화면 문구와 상태(승인 전은 «주문 불가»)에 드러나야 한다.
- 리뷰·QA는 폐기 예정 프로토타입이라 사용자가 «안 함, 사유 기록»을 골랐다. 화면 확인 생략 사유를 `~/.devkit/screen-check-skips.jsonl`에 남겼다(ds-lab 기준).
- 전면 재제작은 CLAUDE.md상 설계·기획 변경이라 사용자 승인이 필요하다. 승인 전에는 코드를 건드리지 않는다.
- 훅 정리 요청(사용자): «지금 훅에서 쓸데없이 잡히는거 잇잖아 이거 처리좀해줘». 원인을 찾았다 — `tools/progress-gate.js`의 `classify.isCode`가 `.DS_Store` 같은 OS 파일을 코드로 세고, 세션이 만진 파일이 0건이면 작업트리 전체의 미커밋 변경을 이 세션 것으로 귀속한다. 그래서 조회만 한 세션도 «완료 기준 표 없음»으로 막혔다. 제안 번들은 devkit 쪽이라 이 세션에서 쓰지 못했다.

## 4. 다음 첫 행동
이어받기 한 줄: 백엔드 기동 확인 → step-7 화면 확인 → 완료 판단

- **다음 첫 행동:** step-7 사람 화면 확인: worktree `.worktrees/trading-web-shadcn-rebuild`(브랜치 `feature/trading-web-shadcn-rebuild`, HEAD `af1bd4d`). 먼저 백엔드 셋(trading 8080, collector 8081, quant 8082)이 떠 있는지 `curl` 로 확인, 꺼져 있으면 사람에게 기동 방식을 물음(compose 결함 알려짐). 뜨면 `frontend/trading-web` 에서 `npm run dev`(5173) 띄우고 사람이 화면 7개를 실데이터로 봄. 함께 볼 것: 알림 영역 넘침(R4-C1 스크롤 막대 아래 8px, R4-C2 알림 둘레 여백 띠가 뒤 화면 클릭을 막는 대가를 받아들일지), step-6 화면(브로커·수집 현황·구독 관리) 시각 확인. 결과는 `steps/step-7.md` §6·§8 에 기록하고 §4 완료 기준을 채움. 그 뒤 기능 완료 여부를 사람에게 물음(완료면 `Done:` 꼬리표). 주의: 리뷰어 상한 게이트는 이미 넘었으니 리뷰어를 또 띄우려면 «한 회차 더» 답이 필요함. 맥 부하가 36을 넘으면 `concurrency-budget.js wait --weight 1 --reserve` 를 백그라운드로. /clear 뒤 기능 점유 이전은 편집 게이트가 한 번 막은 뒤 팝업 «이 세션으로 옮겨 이어가기» → `session-scope.js rebind <state.md 절대경로>`. 섬김: GL6
- step-6 후속(findings 원장 `review-verdict --record` 32건): nit P16~P30, R1-C2(알림 영역 이름 «체결 알림»), R1-Q1(브로커 행 «다시 조회» 실패 시 «조회 뒤 체결» 안내 사라짐), R2-C2(측정 없는 `useCallback`), KIS 구독 두 경로 통합(백엔드 단계). 섬김: GL6
- 후속(사람 결정 시): 시험 도구 상향(vitest 5·jsdom 31·react-router 8) — Node 26 상향으로 막힘이 풀림, 사용자는 «Node만» 을 골라 따로 미룸. 섬김: GL6
- step-5 후속(findings `7d02bbdb501d`, 21건): P08 Safari 내려받기·P09 체결마다 전체 주문 재요청 등. 섬김: GL6
- 별도 작업(사용자 결정 2026-11-15, FLAG-23): 해외 종목 주문용 거래소 정보 — collector 해외 카탈로그(`YfinanceSymbolResponse`)에 거래소 필드를 넣고 프런트 `symbols.ts` 의 `ORDER_MARKET_OF_CATALOG` 를 채움. 착수 때 KIS·토스 공식 문서로 거래소 코드 대조(`MarketType` 에 AMEX 없음). 섬김: GL4
- step-4 후속(findings 원장): R3-01~03(버린 시도 늦은 응답 시험 빈칸·무효화 범위), L3·L4·L6 나머지·L7·L10·L11·L19~L31. 후속 34건 조각(`942ec3c0c0ad`)이 앞 세션 29건(`dc330a4e8f5c`)과 겹칠 수 있음 — 정리 때 중복 확인. 섬김: GL7
- 규칙 정리 재개(devkit v0.96.0 릴리즈 뒤, 사용자가 알려주면): §2 «여섯 번째 이어받기» 줄의 재개 순서대로. 삭제는 실행 직전 사람 확인. 섬김: GL5
- 정리: `design-lab/antd`·`astryx`·`mantine` 삭제 여부와 `ds-lab` worktree 처분을 사용자에게 묻고, 5181 서버를 종료한다.
- 별건(우선순위 낮음): 훅 오발동 제안 번들 작성. 기존 devkit 제안 절차(propose-harness-change)로, 소비 레포 세션이라 번들은 `~/.devkit/handoffs/devkit/<id>/`에 둔다.

## 5. 주의·함정
- 메인 체크아웃은 첫 편집부터 막힌다. 기획 문서도 feature-init 도구로 만든 worktree 안에서 쓴다.
- /clear 뒤 새 세션 id 로 바뀌면 worktree 편집이 세 번 막힌다: 이전 세션의 라이브 표식(`~/.devkit/live/<해시>/<세션id>`, 60분 유효), 기능 점유, 미커밋 귀속. 이번엔 사람 확인 후 표식 파일 삭제와 `session-scope.js rebind <파일>` 로 풀었다.
- 서브에이전트를 한꺼번에 띄우면 맥 부하 가드가 막는다(부하 약 73일 때 4개 동시 시작 차단 → 대기 도구로 기다림). 병렬은 부하를 보고 한다.
- 에이전트가 `npm create vite` 같은 경로 인자 명령과 `rm -rf`를 훅에 막혀 수동으로 우회했다. antd 프로토타입의 Vite 구성은 정식 템플릿과 100% 같지 않을 수 있다.
- 에이전트들은 화면을 눈으로 거의 못 봤다. 간격·폭·다크 모드·좁은 폭 배치는 사람이 직접 보고 판단해야 한다.
- 기존 화면 목록 문서의 불확실 15건(인증·역할 없음, 포트폴리오 «차트»가 표뿐임, API 접두사 혼재 등)은 재제작 기획에서 확인하거나 결정해야 한다.
- 공통 데이터에서 포지션 수량은 체결 이력과 맞물리지 않는 고정값이다(프로토타입용). 실제 구현에서는 서버 값을 쓴다. 금액·수량은 문자열(BigDecimal) 규칙을 지켜야 한다(CLAUDE.md의 금융 안전 규칙).
- Stop 훅(진행문서 게이트, 리뷰·QA 게이트)이 시험 코드 때문에 반복해서 떴다. 이 세션은 코드 변경이 없는 기획 세션이면 덜 뜬다.
- 이 세션이 `trading-web-visual-redesign`의 완료 기준 표를 «면제»로 기록했다(사유: 이 세션이 그 기능을 다루지 않음). 그 기능을 실제로 이어서 작업한다면 표를 새로 만들어야 한다. 기록이 어느 체크아웃의 `progress.md`에 들어갔는지는 확인하지 못했고, `ds-lab`의 `progress.md`에 변경이 보인다.
- 메인 체크아웃에는 이 세션이 만들지 않은 미커밋 변경이 있다(`trading-web-visual-redesign` 문서 5건과 `planning-approval.md`·`steps/step-7.md`, `backtest-multifactor-kr-investor-flow/docs/`, `frontend/trading-web/src/docs/`). 건드리지 않는다. 메인 HEAD(0f57687)가 `ds-lab` 기준(ac091fe)보다 앞서 있어, 기획은 최신 main 기준으로 한다.

## 6. 관련 파일·경로
- worktree: `/Users/dongwoo/Desktop/paper-trading/.worktrees/ds-lab` (브랜치 `exp/ds-lab`, 미커밋, origin/main ac091fe 기준)
- 화면·기능 목록: `.worktrees/ds-lab/docs/reference/frontend-inventory.md`
- 공통 사양·데이터: `.worktrees/ds-lab/design-lab/_shared/{SPEC.md,data.ts,format.ts,tsconfig.json}`
- 선택된 후보 프로토타입: `.worktrees/ds-lab/design-lab/shadcn` (서버 `http://localhost:5181/`)
- 나머지 후보 프로토타입: `.worktrees/ds-lab/design-lab/{antd,astryx,mantine}` (서버는 종료됨)
- 메모리: `~/.claude/projects/-Users-dongwoo-Desktop-paper-trading/memory/frontend-rebuild-from-scratch.md` (갱신 필요)
- 훅 원인 분석 근거: devkit 플러그인 `tools/progress-gate.js`의 `classify`와 `runHook`의 추적 0건 폴백

## 7. 검증 상태
- 직접 확인: `git worktree list`에 `ds-lab`만 남음(이전 시험 4개 삭제됨), `curl http://localhost:5181/` 200, 5182~5184는 연결 안 됨(종료됨).
- 에이전트 보고(직접 재실행하지 않음): 4개 후보 모두 `npm run build`와 `npm run lint` 통과, `_shared`는 `npx tsc --noEmit -p _shared` 오류 0. 후보 빌드 재실행은 훅이 다른 worktree의 `dist` 쓰기를 막아 하지 못했다.
- 미실행: 단위·통합 테스트 없음(프로토타입이라 대상 아님), 시각 QA 없음.
- 2026-11-15 두 번째 이어받기: 문서만 변경(코드 없음). 빌드·테스트 대상 아님.
- 2026-11-15 다섯 번째 이어받기(`fc584f2` 기준, 메인 세션 직접 실행): `npm run build` 0 · `npm run lint` 0 · `npm test -- --run` 31개 파일 414 통과. Node 20.19.0 은 maker 가 410건 시점에 3회 통과 보고(그 뒤 시험 파일 1개 추가분은 Node 20 재실행 안 함). 뮤테이션 시험은 미실행(커밋 뒤 재실행 필요, panel.md).
- 2026-11-15 여섯 번째 이어받기(미커밋 step-4, 메인 세션 직접 실행, Node 26): `npm run build` 0 · `npm run lint` 0 · `npm test -- --run` 48개 파일 604 통과. Node 20.19.0 은 maker 가 592건 시점 2회 통과 보고(그 뒤 시험 2개 추가분은 재실행 안 함). 리뷰 패널 판정 «불가 — 막음 2 · 후속 29»(`review-verdict.js`).
- 2026-11-16 열 번째 이어받기(`af1bd4d` 기준, 메인 세션 직접, Node 26): `npm run build` 0 · `npx eslint .` 0 · `npm test -- --run` 80개 파일 1226 통과 1 실패(`positions.test.tsx` 접근성 시험 5초 시간 초과, 부하 약 50, 단독 재실행 15/15 통과, 이번 세션 두 번 같은 꼴 → findings). 리뷰 판정(`review-verdict.js rereview-4.md --previous panel.md --previous rereview-1.md --previous rereview-2.md --previous rereview-3.md`): «가능 — 막음 0 · 미해결 0 · 후속 2». 리뷰어 브라우저 실행 실패(SEGV·abort)로 알림 영역 배치는 CSS 명세 판단뿐, 실제 브라우저 확인 없음. 판정 기록은 체크아웃 루트에서 돌려야 원장이 루트에 쌓임(리뷰 폴더에서 돌리면 그 아래 docs/findings 가 생김).
- 2026-11-16 아홉 번째 이어받기(`edf7d25` 기준, 메인 세션 직접, Node 26): `npm run build` 0 · `npx eslint .` 0 · `npm test -- --run` 80개 파일 1220 통과. 리뷰 판정(`review-verdict.js rereview-2.md --previous panel.md --previous rereview-1.md`): «불가 — 막음 R2-C1 1건 · 후속 1», 회차 상한 3회차 도달, 사람 결정 «일부만 머지». 실제 브라우저·실데이터 확인 없음(step-7).
- 부산물: 이 세션이 collector 소스 폴더를 cwd 로 둔 채 도구를 돌려 `backend/collector-api/src/main/kotlin/com/papertrading/collector/docs/proposals/.gitignore`(미추적)가 생김. 커밋하지 말고 지울지 사람 확인(review/docs/proposals/ 와 같은 종류).
- 부하 가드: 다른 세션 에이전트가 많아 서브에이전트가 자주 막힘 → `concurrency-budget.js wait --weight <n> --reserve` 백그라운드로 기다린 뒤 띄움. 리뷰어 넷은 무게 3.5.
- 기록 도구 함정: `record-findings` 는 리뷰 출처 행에 조항이 없으면 묶음 전체를 거절함(출처를 implementation 으로). panel.md 근거 조항은 devkit `docs/findings/promotion/vocab.json` 어휘만 통과.
- 커밋 함정: 커밋 전 검사가 같은 명령 안의 `git add` 이전 인덱스를 읽음 → 스테이지와 커밋을 따로 실행. 리뷰 should-fix 를 고친 커밋은 근본 원인 사슬(`root-cause.md`)의 수정 파일 목록에 바뀐 소스 전부가 있어야 통과.
