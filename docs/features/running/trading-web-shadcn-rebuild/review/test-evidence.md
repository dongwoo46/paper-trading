# QA 증거 — step-3 공통 셸 (HEAD 9d23dfd 대비 미커밋 변경)

> 2026-11-15 · tester(QA 렌즈 + 시험 품질 렌즈) · 대상 `frontend/trading-web/**`(CLAUDE.md 제외) · 명세 step-3.md §4·§8, development-plan §6

## 작성자 증거(다시 돌리지 않음)
- build=0, lint=0, 29개 파일 362 통과 — 작성자 로그 `/private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/edefc0c4-28be-45ad-b34d-40c3b7baa21f/scratchpad/step3-test.log`
- 작성자 변이 실험 뒤 복구 확인: 저장소 밖 `.bak` 2개(`theme-select`·`use-account-query`)와 현재 파일이 `cmp` 로 같음

## 완료 기준별 판정

| 완료 기준 | 판정 | 근거 |
|---|---|---|
| 라우트 7개·내비 그룹·서비스명 | 증명함 | `src/app/shell.test.tsx:30-74` 역할 쿼리로 제목·그룹·항목 순서 단언 |
| 계좌 선택 LIVE 제외·선택 유지 | 증명함 | `selected-account.test.tsx:69-90`(다시 그리기까지), `accounts.test.ts` |
| EDGE-03 계좌 전환 경쟁 | 증명함(한 순서만) | `selected-account.test.tsx:148`, 작성자 변이(키에서 accountId 제거 → 실패). 옛 응답 보류 + 체결 수신 순서는 아래 임시 시험으로 확인 |
| 체결 SSE 토스트 5·무효화·5초 유예 | 증명함 | `connect-execution-stream.test.ts`(가짜 타이머 4999/5000 경계), `execution-stream-provider.test.tsx`, 셸 시험 |
| 4상태 틀(다시 시도 재요청) | 일부 | 틀은 콜백(`vi.fn`)만 확인 — `data-region.test.tsx:37-55`. 실제 재요청 연결은 시험 없음(Q5) |
| P5 가림 golden | 증명함(정한 범위 안) | `redact.test.ts`, `data-region.test.tsx:74`. 범위 밖 우회는 Q1·Q2 |
| 서랍 ESC·포커스, 테마 유지, axe 0 | 증명함 | `shell.test.tsx:216-325` |
| `.only`·`.skip`·`todo` | 0건 | `grep -rnE "\.(only|skip|todo)\("` 결과 없음 |
| `await` 누락 | 0건 | 새 시험의 `click`·`act`·`eventually`·`render` 줄 전부 `await` |

## 지적

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 회귀 | 확신도 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| Q1 | `src/shared/lib/redact.ts:12,16` | KIS 계좌번호 앞 8자리(`CANO`)만 따로 나오면 안 가려짐. `CANO=12345678 ACNT_PRDT_CD=01` 이 그대로 나옴. 백엔드가 `CANO` 를 쿼리 값으로 보냄(`KisOrderRestClient.kt:103`) — 호출 실패 문구에 주소가 실리면 화면에 그대로 뜸. §8 가정(10자리 이상만 가림) 밖이라 사람 결정 필요 | should-fix | 이 변경 | n | 중 | label:오류 원문 가림(P5·RULE-11) |
| Q2 | `src/shared/lib/redact.ts:9-10` | 키=값 목록에 `\b` 가 걸려 `client_secret`·`accessToken`·`clientSecret` 은 안 잡힘. `Authorization: Basic …` 도 그대로. 값이 32자 미만이면 다른 규칙도 못 잡음 | should-fix | 이 변경 | n | 중 | label:오류 원문 가림(P5·RULE-11) |
| Q3 | `src/app/providers/theme-provider.tsx:87` · `src/features/selected-account/selected-account.test.tsx:101` | 저장소가 막힌 경우(SecurityError) 실제 앱 구성에서는 바깥 ThemeProvider 가 먼저 예외를 던져 셸이 아예 안 그려짐. 시험은 SelectedAccountProvider 만 따로 그려서 «선택은 동작한다» 를 보이지만 사용자에게는 성립 안 함. `localStorage` 가 null 인 경우(TypeError)는 `readStoredAccountId` 도 그리는 중에 예외를 던짐 | should-fix | 기존(theme-provider) + 이 변경(시험 주장) | n | 상 | label:저장소 예외·시험이 주장하는 동작 |
| Q4 | `src/features/selected-account/selected-account-storage.ts:23` | `setItem` 이 QuotaExceededError 를 던지면 선택은 바뀌지만 onChange 밖으로 예외가 새어 처리 안 된 오류로 보고됨. §8 가정(«그 밖의 예외는 던짐»)과 같은 동작이지만, 계획 §2-5 의 «localStorage(try/catch)» 와는 어긋남 | nit | 이 변경 | n | 중 | label:저장소 예외 |
| Q5 | `src/app/shell.test.tsx:124-135` · `src/shared/ui/data-region.test.tsx:37-55` | «다시 시도 → 재요청» 을 증명하는 시험이 없음. 셸 시험은 버튼이 있다는 것만 보고 누르지 않음. DataRegion 시험은 콜백 호출만 봄. 상단 바 버튼의 `onClick` 연결을 끊어도 막을 시험 없음(코드를 읽고 판단함, 변이 실험은 안 함). 지금 동작은 임시 시험으로 정상 확인 | should-fix | 이 변경 | n | 상 | label:시험이 행동을 증명하는가 |
| Q6 | `src/shared/lib/redact.test.ts:19-27,52-55` | 경계값 golden 없음: 9자리(그대로)와 10자리(가림), 31자와 32자 불투명 문자열. `MIN_ID_DIGITS`·`{32,}` 가 바뀌어도 시험이 못 잡을 수 있음 | nit | 이 변경 | n | 중 | label:경계값 시험 |
| Q7 | `src/app/shell.test.tsx:113` | 시험 이름은 «새로고침 뒤에도 유지» 인데 저장소에 쓴 것만 봄(다시 그리기는 `selected-account.test.tsx:78` 에서 따로 확인됨) | nit | 이 변경 | n | 상 | label:시험 이름과 단언 일치 |
| Q8 | `src/features/execution-stream/execution-stream-provider.test.tsx:122` | `expect(invalidate).toHaveBeenCalled()` 인자 없음 — 무슨 키든 통과함. `{ queryKey: ["orders"] }` 로 좁혀야 함 | nit | 이 변경 | n | 상 | label:약한 단언 |
| Q9 | `src/features/execution-stream/connect-execution-stream.ts:87` | 이미 예약된 `retryTimer` 가 있는지 안 보고 덮어씀. 같은 연결이 CLOSED 오류를 두 번 내면 연결 3개가 생기고, 정리한 뒤에도 1개가 열린 채 남음(임시 시험). 실제 브라우저는 CLOSED 오류를 한 번만 내므로 방어 코드 수준 | nit | 이 변경 | n | 하 | label:타이머 수명 |

## 실행한 엣지 시험(임시 — 저장소 밖에서 돌리고 지움)
- 방법: 저장소 밖 임시 폴더에 시험 파일과 vitest 설정을 두고 앱 `src` 를 별칭으로 가져와 실행. 실행 뒤 파일·폴더 삭제, 작업 트리 변경 0(`git status` 로 확인).
- `redact` 우회 16개 입력 — exit 0(관찰용). 샌 것: CANO 8자리 단독·JSON 필드, 공백·밑줄로 나눈 계좌, 전각 숫자, `client_secret`·`accessToken`·`clientSecret`, Basic 인증, 따옴표 안 공백 뒤 값(`password="******** two"`), 31자 불투명, 이스케이프된 JSON 키, 글자가 앞에 붙은 JWT. 가려진 것: `appsecret: …`, `approval_key` UUID, 글자가 붙은 `acct12345678-01x`.
- 500자 자르기 경계에 Bearer 토큰이 걸침 → 가린 뒤 잘라 `***` 만 남음(새지 않음). 1MB 입력 12ms(역추적 폭주 없음).
- SSE: CLOSED → 3초 재연결 → 새 연결 열림 → «끊김» 뒤 «실시간» 복귀 통과. CLOSED 를 5번 연달아 내도 연결 6개(3초 주기, 폭주 없음). StrictMode 이중 효과 → 연결 2개 중 열린 것 1개. 토스트 띄운 채 언마운트 뒤 60초 흘림 → 남은 타이머 0, `console.error` 0. 필드 빠진 JSON·`side:"HOLD"` → 안내 토스트 2개. 체결 10건 연달아 → 토스트 5개, 무효화 20회.
- EDGE-03 + SSE: 1번 계좌 응답 보류 → 2번 전환 → 체결 수신 → 2번만 다시 받음(요청 순서 `[1,2,2]`), 늦게 온 1번 응답이 화면을 안 덮음. 1번으로 돌아가면 새로 요청함(`[1,2,2,1]`). 통과.
- 저장된 선택 값 `"abc"`·`"-1"`·`"1.5"`·`" 2"`·`"2 "`·`"9007199254740993"`·`""` → 첫 계좌. `"02"` → 2번(앞 0 허용, 해 없음).
- 저장소 예외: QuotaExceededError → 선택은 2로 바뀌나 window 오류 1건(Q4). `localStorage=null` → 그리는 중 TypeError, 빈 화면(Q3). SecurityError + ThemeProvider 포함 구성 → SecurityError, 셸 안 그려짐(Q3).
- 상단 바 «다시 시도» 클릭 → 계좌 목록 요청 2회, 목록 회복. 통과(지금 동작은 정상, 막는 시험이 없을 뿐 — Q5).

## 확인 못 함
- 실제 브라우저의 저장소 차단 동작(jsdom 대역으로만 봄), 백엔드가 `CANO` 가 든 문구를 실제로 응답에 싣는지(코드 경로만 확인).
- `evidence-head stamp` 안 함 — 미커밋 변경을 대상으로 돌려서 도구가 거부하는 경우.
