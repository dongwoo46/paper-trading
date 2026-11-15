# 실행 상태 — trading-web 전면 재제작 (shadcn/ui)

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| 기능 | `trading-web-shadcn-rebuild` |
| 브랜치 | `feature/trading-web-shadcn-rebuild` |
| 갱신일 | 2026-11-15 |
| 전체 상태 | step-3(공통 셸) 구현·리뷰 수정 완료(커밋 전 검토 대기) — 다음은 step-4(원장 화면) |

## 1. 현재 위치

제품 재기획과 화면 지도 v3를 확정했고, tech-planning 으로 `development-plan.md` 를 썼다. 실제 API 대조(FLAG-08) 결과 없는 영역은 사용자 결정(DEC-02~09)으로 빼거나 줄였고 명세에 반영해 기획을 재승인했다. 로드맵 7단계를 아래에 두었다. step-1 로 옛 앱을 지우고 shadcn base-nova 골격으로 교체했다(화면·API 클라이언트는 아직 없음).

## 2. 로드맵

| step | 제목 | 상태 | 파일 | 비고 |
|---|---|---|---|---|
| 1 | 교체 골격 | 완료 | steps/step-1.md | 옛 앱 삭제 + shadcn base-nova 골격 한 커밋. build·lint·test 통과 |
| 2 | 경계 계층 | 완료 | steps/step-2.md | 무손실 파싱·디코더·오류 정규화·금융 값 유틸 6종. build·lint·test 통과(Node 20.19.0 포함) |
| 3 | 공통 셸 | 완료 | steps/step-3.md | 라우트 7개·내비·상단 바·체결 SSE 토스트·4상태 틀·서랍·테마, P5 가림. build·lint·test 통과(Node 20.19.0 포함). 커밋 전 |
| 4 | 원장 화면 | 완료 | steps/step-4.md | 계좌·포지션, 주문. 커밋 288a645·7ce7b31 |
| 5 | 조회 화면 | 완료 | steps/step-5.md | 거래 내역, 포트폴리오·성과(세금 포함), 홈. 리뷰 패널(review/step-5/panel.md, 판정 가능) 뒤 수정 회차 1. build·lint·test 958 통과(Node 26·TZ=UTC·Node 20.19.0). 세금 상태는 초안/확정(사용자 결정) |
| 6 | 0단계 화면 | 완료 | steps/step-6.md | 브로커 연동, 수집 현황·구독 관리. 리뷰 5회(review/step-6/ panel·rereview-1~4), 4회차 판정 가능(열린 막음 0). R2-C1·R3 알림 영역 고침은 커밋 `379f651` 과 step-7 커밋 |
| 7 | 마무리 대조 | 진행 중 | steps/step-7.md | v3 §11 대조 끝(렌더되는 뺀 영역 0), R3 고침 끝. 남음: 사람 화면 확인(백엔드 기동 필요, 사람 결정으로 다음 세션) |

## 2-1. 산출물

| 파일 | 내용 |
|---|---|
| `feature-spec.md` | 목적·흐름·상태·규칙·API 요구·완료 기준 |
| `open-questions.md` | 쟁점 10건과 고위험 ASK 추천안 |
| `inputs/screen-spec-v2.md` | 12개 화면 정보 구조 사양(ds-lab 원본 복사본) |
| `inputs/frontend-inventory.md` | 기존 프런트엔드 기능 목록(ds-lab 원본 복사본) |
| `product-replan-draft.md` | 제품 재기획(확정) |
| `screen-spec-v3.md` | 단계별 화면 지도, 0·1단계 화면 상세 |

## 3. 다음 행동

1. ~~옛 `trading-web-visual-redesign` state 에 대체 표기~~ (2026-11-15 완료)
2. 재기획 산출물 커밋(사용자 지시 2026-11-15).
3. ~~tech-planning~~ (2026-11-15 `development-plan.md`, DEC-02~09 반영·명세 갱신·기획 재승인 완료) → ~~로드맵·step-1 골조~~(2026-11-15) → 사람이 tech-plan 승인 → step-1 착수 직전 옛 trading-web 삭제 사람 재확인(DEC-01).

## 3-1. 변경 이력

| 날짜 | 변경 | 이유 |
|---|---|---|
| 2026-11-15 | 사용자 설계 메모를 `inputs/user-design-notes-2026-11-15.md` 로 보존 | 대화에만 있던 입력(도메인 6개, 분석 에이전트 구상, «이때 샀으면», 단계 구상) |
| 2026-11-15 | FLAG-01 corrected, FLAG-02·06 confirmed, FLAG-05 범위 변경 | 사용자 답변 |
| 2026-11-15 | spec 상태를 blocked 로 | 화면 목록이 제품 재기획에 좌우됨 |
| 2026-11-15 | `product-replan-draft.md` 확정, 0단계(토스·KIS 계정 연동, 조회·시세만) 추가 | 사용자 답변·지시 |
| 2026-11-15 | 루트 `README.md` 를 `readme-draft.md` 본문으로 교체(worktree, 미커밋) | 사용자 승인 |
| 2026-11-15 | `screen-spec-v3.md` 작성, feature-spec 을 0·1단계 범위로 갱신, FLAG-05 corrected, FLAG-11·12·13 추가 | 인계 이어받기, 재기획 확정 반영 |
| 2026-11-15 | 기획 승인: v3 «추천안대로 승인», FLAG-03 운영자 이름, FLAG-04 금액은 서버만, FLAG-11 받지 않음, FLAG-12 차트 없음, FLAG-13 메모 넣음 | 사용자 팝업 답 |
| 2026-11-15 | 옛 visual-redesign state 에 대체 표기 | FLAG-02 반영 |
| 2026-11-15 | feature-planning 점검 반영: 딱지 `물어봄→스펙` 정리, 낡은 표기 정리, FLAG-14(초기 상태)·15(대사 확인 처리자) 추가 | 스킬 없이 고친 명세 점검(인계 §4), 사용자 승인 |
| 2026-11-15 | `development-plan.md` draft 작성: FLAG-08 대조(§4-1), 삭제 시점 D2(삭제+골격 한 커밋), 화면·영역별 가능성(🔴 2곳), 사람 결정 DEC-01~09 | tech-planning |
| 2026-11-15 | DEC-02~09 추천안 A 반영: feature-spec(RULE-03 좌표 예외·RULE-12 축소·EDGE-10 숨김·§4·§5·§7·§11), v3(§3~§10, §11 «API 대기» 신설), open-questions(FLAG-08 닫음, FLAG-16~21 추가), development-plan(§0·§1 🔴→🟡·§2 D9·D11·D12·D17·§3·§5·§6·§8-2 결정 열) | 사용자 팝업 답(코디네이터 전달) |
| 2026-11-15 | DEC-01 사용자 승인(삭제·골격 진행). step-1 중 D15(a) 일치 1건(`.gitignore`)으로 멈춤 → 사용자 결정: (a) 검사 범위를 `src/` 로 한정(예외 목록 없음, `.gitignore` 유지), (b) CSS 변수 `generatorStandardNames` 42개 분리·금지 65개 승인. step-1 완료 | 생성기 산출물 `.gitignore` 가 옛 파일과 같은 blob, 계획 D15 문구는 «새 src» |
| 2026-11-15 | step-2(경계 계층) 완료. 안전 정수 변환을 `src/shared/lib/safe-integer.ts` 에 두고 float 허용 목록을 이 파일 + `chart-coordinate.ts` 로 확정. 계획 밖 가정 5건은 steps/step-2.md §8 | development-plan §5 2단계, 설계 승인 2026-11-15 |
| 2026-11-15 | step-3(공통 셸) 구현 완료. react-router 는 Node 20 엔진 때문에 7.18.5 로 고정, 오류 원문 가림(P5) 반영, 계획 밖 가정은 steps/step-3.md §8 | development-plan §5 3단계, 설계 승인 2026-11-15 |
| 2026-11-15 | step-3 리뷰 should-fix 9건(T1~T9) 수정(사용자 결정): 오류 원문 가림 보강, 데이터 기준 시각·수집 점·SSE 재연결 보강, 저장소 차단 대비, 선택 상자 유지, 재요청 시험. 방식과 근거는 steps/step-3.md §8 | review/panel.md T1~T9 |
| 2026-11-15 | step-4 리뷰 패널 1회차 수정(사용자 결정): 주문 접수 여부 모름은 «접수 확인 중»+입력 잠금+같은 키 자동 재전송, 종목은 국내·해외 탭 목록 선택, 자릿수 상한(수량 8·가격 4), 폴링 실패 때 표 유지, 가용 예수금·계좌 카드·포지션 정렬/검색/상세/«주문» 이동. 해외 주문 시장·가정 값은 open-questions FLAG-22~25, 방식은 steps/step-4.md §8 | review/panel.md L1~L18 |
| 2026-11-15 | step-4 수정 회차 2(재리뷰 R2-01·R2-02, 사용자 결정): 한 번이라도 모른 주문은 뒤 4xx·2xx 해독 실패로 «실패» 확정·새 키 안 함, 3번 이어지면 «접수 여부 확인 필요»(경고 뒤 «새 주문 작성» 만 새 키), 해외 보유 종목의 포지션 «주문» 이동 허용, feature-spec EDGE-01·v3 §6 반영. 방식은 steps/step-4.md §8, 가정은 open-questions FLAG-22 | review/panel-rereview-1.md |

| 2026-11-15 | step-5 계획: 포트폴리오 «총 손익»·홈 «누적 손익» 빼고 API 대기(`pnlAmount` 서버 뜻이 «총자산 − 예수금»), v3 §4·§9·§11 갱신 | 사용자 팝업 답(step-4 계좌 화면과 같은 기준) |
| 2026-11-15 | step-5(조회 화면) 구현 완료. 세금 요약 응답 `status` 는 `DRAFT`·`FINAL`(계획·v3 §9-2 의 READY/RUNNING/FAILED 아님)이라 «초안/확정» 표시 + 재계산 진행·실패는 요청 결과로 표시(임시, v3 문구 수정은 사람 확인 뒤), 종료되지 않은 과세연도는 `force=true` 재계산, 세금 탭은 LOCAL 계좌만. recharts 3.10.1 정확 고정. 방식과 근거는 steps/step-5.md §8 | 백엔드 DTO 대조(RISK-02) 결과 |
| 2026-11-15 | Node 20 → 26: `frontend/trading-web/.nvmrc` 신설(단일 출처), CI `node-version-file`, `package.json` `engines >=26`. development-plan D12·DEC-08 의 «CI Node 20 유지»를 대체. 시험 도구 고정(vitest 4.1·jsdom 28·react-router 7)은 그대로, 올리는 건 따로 | 사용자 요청(Node 20 지원 종료 2026-04)·팝업 답 «Node 26, Node만, step-5 커밋 뒤» |

리뷰·QA 보류: step-3 리뷰(review/panel.md) 뒤 T1~T9 수정분(fc584f2)은 재리뷰 안 함 — 막는 지적 0건이라 재리뷰 대상 없음, 수정분은 build·lint 0·시험 414 통과로 확인(사용자 결정 2026-11-15)

## 4. 막힘·이슈

| 이슈 | 영향 | 후속 |
|---|---|---|
| 전략·비교·AI 연구·사건 분석·백테스트 화면의 백엔드 API 없음 | 범위·순서 | FLAG-01 |
| 옛 `trading-web-visual-redesign` 과 범위 겹침 | 점유·중복 | FLAG-02 |
