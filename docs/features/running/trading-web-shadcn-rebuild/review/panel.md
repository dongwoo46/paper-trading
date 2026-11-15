# 리뷰 패널 — step-3 공통 셸 (HEAD 9d23dfd 대비 미커밋 변경, frontend/trading-web/** · CLAUDE.md 제외)

> 2026-11-15 · 코드(code-reviewer) · 정합(spec-reviewer) · QA(tester, 엣지+시험 품질 렌즈)
> 건수: 코드 10 · 정합 5 · QA 9 = 24 → 중복 제거 후 21
> step-1·2 패널(P1~P22)은 git `eed648f` 판에 있음. 이번 ID 는 T 로 시작

## Findings

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 출처 에이전트 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| T1 | frontend/trading-web/src/shared/lib/redact.ts:10 | 키=값 가림이 `\b`·밑줄 표기만 잡아 `accessToken`·`clientSecret`·`client_secret`·`id_token` 값과 `Basic` 인증 값(32자 미만·`/` 포함)이 그대로 나감(실측 16입력 중 12 누출) | should-fix | 이 변경 | n | 코드+QA | label:regex-gate-false-negative |
| T2 | frontend/trading-web/src/shared/lib/redact.ts:11 | 계좌 본번 8자리만 있는 꼴(`CANO=12345678`, `계좌 12345678`)과 글자·밑줄에 붙은 10자리가 안 가려짐. 백엔드가 CANO 를 쿼리 값으로 보냄(KisOrderRestClient.kt:103) | should-fix | 이 변경 | n | 코드+QA | label:regex-gate-false-negative |
| T3 | frontend/trading-web/src/app/shell/use-latest-data-time.ts:9 | «데이터 기준» 시각이 캐시 전체 최댓값이라 10초 상태 점 폴링이 늘 끌어올림, trading-api 가 죽어도 신선해 보임(v3 §2-4·v2 §1-9 뜻과 어긋남) | should-fix | 이 변경 | n | 코드+정합 | label:metric-measures-wrong-scope |
| T4 | frontend/trading-web/src/app/shell/account-select.tsx:26 | 백그라운드 재조회 실패(데이터 유지·status=error)에 선택 상자 전체를 오류로 바꿔, 선택 계좌는 살아 있는데 보거나 바꿀 수 없음 | should-fix | 이 변경 | n | 코드 | label:required-state-not-designed |
| T5 | frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts:18 | 5초 유예가 Firefox 기본 재연결 지연(5초)과 같고 서버가 `retry:` 를 안 보내 300초 만료마다 «끊김» 깜빡임(브라우저 기본값 실측 안 함) | should-fix | 이 변경 | n | 코드 | label:env-or-local-state-assumed |
| T6 | frontend/trading-web/src/features/connection-status/use-connection-status.ts:43 | 수집 현황 점이 응답 성공이면 항상 정상, `modes[].connectionStatus` 를 안 씀 → WS 끊김에 브로커 점 오류·수집 점 정상 동시 표시(v3 §2-2, RULE-13) | should-fix | 이 변경 | n | 정합 | label:required-state-not-designed |
| T7 | frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts:83 | «끊김» 뒤 재시도는 계속되는데 재연결 중 표시가 사라짐(EDGE-02 «재연결 중임을 표시») | should-fix | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| T8 | frontend/trading-web/src/app/providers/theme-provider.tsx:87 | 저장소 차단(SecurityError)·`localStorage=null` 이면 ThemeProvider 가 먼저 던져 셸이 안 그려짐. 계좌 공급자 단독 시험이 «선택은 동작»을 주장하나 실제 앱에선 불성립(ThemeProvider 쪽은 step-1 기존 코드) | should-fix | 이 변경 | n | QA | label:required-state-not-designed |
| T9 | frontend/trading-web/src/app/shell.test.tsx:124 | «다시 시도 → 재요청» 시험 없음(셸 시험은 안 누르고 DataRegion 시험은 콜백만 봄) | should-fix | 이 변경 | n | QA | TT1 |
| T10 | frontend/trading-web/src/features/execution-stream/execution-stream-provider.tsx:41 | 체결마다 `cancelRefetch: true` 기본값으로 무효화, 체결 몰림에 요청 2N 시작 | nit | 이 변경 | n | 코드 | label:redundant-work-per-item |
| T11 | frontend/trading-web/src/features/selected-account/selected-account-provider.tsx:54 | `useMemo` 의존성 `query` 가 렌더마다 새 Proxy 라 메모 무효 | nit | 이 변경 | n | 코드 | label:redundant-work-per-item |
| T12 | frontend/trading-web/src/app/shell/use-latest-data-time.ts:8 | subscribe 함수가 렌더마다 새로 생겨 구독을 매번 풀고 다시 검 | nit | 이 변경 | n | 코드 | label:redundant-work-per-item |
| T13 | frontend/trading-web/src/features/execution-stream/toast-region.tsx:24 | 임의 z-index `z-[60]` | nit | 이 변경 | n | 코드 | FE9 |
| T14 | frontend/trading-web/src/shared/ui/error-notice.tsx:1 | 공용 UI 가 `ApiError` 를 직접 import | nit | 이 변경 | n | 코드 | FE26 |
| T15 | frontend/trading-web/src/app/shell/account-select.tsx:47 | 항목은 «계좌명 · 모드» 글자, 배지는 선택 계좌에만(v3 §2-3 «계좌명 + 모드 배지», §8 가정) | nit | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| T16 | frontend/trading-web/src/app/screens.ts:16 | 홈 그룹만 보이는 그룹 제목 없음, §8 가정 기록 없음 | nit | 이 변경 | n | 정합 | label:doc-claim-contradicts-code |
| T17 | frontend/trading-web/src/features/selected-account/selected-account-storage.ts:23 | QuotaExceededError 가 onChange 밖으로 샘(계획 §2-5 try/catch 와 어긋남) | nit | 이 변경 | n | QA | label:required-state-not-designed |
| T18 | frontend/trading-web/src/shared/lib/redact.test.ts:19 | 경계값 golden 없음(숫자 9·10자리, 문자열 31·32자) | nit | 이 변경 | n | QA | TT1 |
| T19 | frontend/trading-web/src/app/shell.test.tsx:113 | 이름은 «새로고침 뒤에도 유지»인데 저장소 쓰기만 확인 | nit | 이 변경 | n | QA | TT1 |
| T20 | frontend/trading-web/src/features/execution-stream/execution-stream-provider.test.tsx:122 | `toHaveBeenCalled()` 인자 없음, 어떤 키로 무효화해도 통과 | nit | 이 변경 | n | QA | TT1 |
| T21 | frontend/trading-web/src/features/execution-stream/connect-execution-stream.ts:87 | 재연결 예약을 확인 없이 덮어씀, CLOSED 두 번이면 연결이 남음(실브라우저는 한 번만 냄) | nit | 이 변경 | n | QA | label:required-state-not-designed |

## 충돌
없음.

## 사람 결정 (2026-11-15 팝업)
- should-fix T1~T9 모두 이번 step 에서 수정. nit T10~T21 은 findings 로 넘김.
- T6: 수집 점은 `modes[].connectionStatus` 로 판정(DISCONNECTED 오류, RECONNECTING·빈 목록 주의, 요청 실패 오류).
- T3: 데이터 기준 시각은 화면 데이터 쿼리만 셈(상태 점 폴링·계좌 목록 제외).
- T7: «끊김» 뒤 재시도 중이면 «재연결 시도 중» 보조 글자를 붙임.

## 처리 결과
- T1~T9 수정(steps/step-3.md §5 8번·§6·§8). 수정 뒤 build·lint 0, 31개 파일 414 통과. 막는 지적이 없어 재리뷰는 생략. T17 은 T8 수정(safe-storage)으로 함께 해소.

## 확인 못 함
- 뮤테이션 시험: 변경이 미커밋이라 `mutation-run --base HEAD` 가 대상 없음(exit 4). 커밋 뒤 재실행 필요.
- 실제 브라우저의 저장소 차단·Firefox 재연결 지연, 백엔드가 CANO 를 오류 문구에 싣는지: 코드 경로만 봄.

## 넘길 사항(이번 갭 아님)
- 계좌가 없을 때 `useAccountQuery` 가 영구 `pending` → step 4 에서 `DataRegion` 에 넘기면 스켈레톤이 끝없이 돎.
- `rule-pointer --list` 가 Vite 앱에 `nextjs` 규칙을 걸음(규칙 연결 오지정 의심).

<!-- devkit:standard-list hex:7b22636861696e223a22646f63732f66656174757265732f72756e6e696e672f74726164696e672d7765622d73686164636e2d72656275696c642f7265766965772f70616e656c2e6d64222c22726f756e6473223a7b2231223a7b226361757365223a22505220eab8b0eca48020ebb88ceb9e9cecb998eba5bc20eca095ed9598eca78020ebaabbed95a8287472756e6b20ed8c90eca09520ebb688eab08029222c2268656164223a2235323333316436353138363434386534386137653163633433343939613432663434333566336430227d7d7d -->
