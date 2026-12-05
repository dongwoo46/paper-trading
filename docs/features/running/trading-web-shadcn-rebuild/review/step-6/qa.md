# step-6 QA — 브로커 연동·수집 현황·구독 관리 (test-design)

> 독립 Tester 점검. 코드·시험 파일은 고치지 않았고, 확인용 임시 시험은 scratchpad 에서만 돌렸습니다(저장소에 남긴 것 없음).
> 대상: HEAD `347043e` 대비 미커밋 변경 중 `frontend/trading-web/src` 의 브로커 연동·수집 현황·구독 관리 화면과 새 api 모듈. 작성일 2026-11-16.

## 0. 범위·기준

- 범위: `git status` 의 step-6 파일만. `pages/{broker,collector}`, `features/{broker-accounts,broker-status,collector-health,subscription-manager}`, `features/connection-status/ws-status-view.ts`, `shared/api/{collector-health,daily-collect,subscription-sources}.ts`, 수정된 `shared/api/{connection-status,kis-balance,query-keys}.ts`. 경계로 닿는 `use-reconciliation`·`http`·`error`·백엔드 DTO 는 읽기만.
- 기준: `steps/step-6.md` §2(접근)·§4(완료 기준)·§8(결정 1~11), `screen-spec-v3.md` §3·§8·§11.
- 적용 규칙(rule-pointer): common(실패 삼키지 않음)·tests·ui-common, `frontend/trading-web/CLAUDE.md` RULE-07(해지 확인)·RULE-11(비밀값·마스킹)·RULE-13.

## 1. 실행 기록

| 무엇 | 명령 | 종료 | 결과 |
|---|---|---|---|
| 기존 구독 관리 시험(작업 트리 그대로인지 기준선) | `npx vitest run src/pages/collector/subscription-manager.test.tsx` | 0 | 1개 파일 47건 통과 |
| 임시 엣지 시험 — 구독 관리 Q1~Q4 | scratchpad `qa/sub.qa.test.tsx`, `npx vitest run --config <scratchpad>/qa/vitest.qa.config.mjs sub.qa` | 0 | 4건 통과(관찰값을 단언으로 고정, 아래 §2 증거) |
| 임시 엣지 시험 — 해지 대화상자 초기 포커스 Q5 | 같은 파일 `-t Q5` | 0 | 1건 통과 |
| 임시 엣지 시험 — 브로커 B1~B3 | scratchpad `qa/broker.qa.test.tsx` | 0 | 3건 통과 |

- 임시 시험은 프로젝트 시험 도우미(`renderApp`·`stub-fetch`·fixture)를 그대로 쓰고 별도 설정 파일로 scratchpad 경로만 돌렸습니다. 저장소 파일 변경 0(위치: `/private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/9f4021a5-9067-4b5b-aa20-58e526d1bfff/scratchpad/qa/`).
- 전체 시험·build·lint 는 다시 돌리지 않았습니다(작성자 증거: Node 26 build 0, lint 0, 76개 파일 1130 통과).

관찰 기록(임시 시험이 파일로 남긴 값, 원문):

```
Q1 mode = live catalog modes requested = ["live"]
Q2 after tab return: running line = null
Q2 changes = ["POST /api-quant/collect/daily","POST /api-quant/collect/daily"]
Q3 toast = 요청 실패: 서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요. | unknown line = null
Q4 button disabled after success (list refetch pending) = false
Q4 changes = ["POST /api/kis/ws/subscriptions","POST /api/kis/ws/subscriptions"]
Q5 focused = BUTTON "닫기" | DELETE so far = 0
B1 balance calls after shell refresh + focus = 0
B2 balance calls after lookup + shell refresh = 1
B3 reconciliation region present = true | shows 조회 시각 = 조회 시각 2026-11-15 01:05:06 | balance calls = 1
```

## 2. 발견 사항

막는 것(blocker) 0건, 고칠 것(should-fix) 4건, 사소(nit) 3건.

### F1. 구독 관리의 KIS 기본 모드가 실계좌(live)가 됨 — should-fix

- 위치: `frontend/trading-web/src/features/subscription-manager/subscription-manager.tsx:15-16`(`resolveMode` 가 `modes[0]` 을 고름)
- 무엇이 깨지나: collector 기본 설정이 `modes: [paper, live]`(`backend/collector-api/src/main/resources/application.yaml:47-49`)이고 `subscriptions/status` 는 모드를 이름순으로 줍니다(`SubscriptionStatusService.kt:36` `.sorted()` → `live`, `paper`). 그래서 «구독 관리» 를 열면 KIS 실시간이 `live` 모드로 시작하고 카탈로그·구독 목록·구독·해지가 모두 live 로 나갑니다. 주석(«못 받았으면 서버 기본 모드»)과 `DEFAULT_KIS_MODE = "paper"`, §8 5행(«KIS 모의 카드는 paper 줄만, live 는 실계좌 모드»)의 뜻과 어긋납니다. 사용자가 모드 칸을 안 보고 «구독» 을 누르면 실계좌 WebSocket 슬롯을 씁니다.
- 재현 조건: 구독 상태에 모드 `live`·`paper` 두 개(기본 설정 그대로).
- 회귀 여부: 아님(새 화면). 기존 시험 fixture 가 모드를 `paper` 하나로만 줘서 안 잡힘.
- 확신: 높음.
- 증거: 임시 시험 Q1 — 모드 칸 값 `live`, 카탈로그 요청 `mode=live` 한 건.
- 근거 조항: step-6 §8 5행(KIS 모의 기준)·`use-source-data.ts:7-8` 주석. 조항 표지 `label:output-format-assumption-wrong`(서버 목록 순서가 paper 먼저라고 가정).

### F2. 일봉 일괄 수집(·동기화) 실행 중 표시가 탭 전환으로 사라져 중복 실행·결과 소실 — should-fix

- 위치: `frontend/trading-web/src/features/subscription-manager/use-catalog-actions.ts:41-56`(실행 중 상태·`busy` ref 가 컴포넌트 상태), `subscription-manager.tsx:24`(그 훅을 탭 패널 안에서 씀), `pages/collector/collector-page.tsx:18-23`(`TabsContent` — Base UI 탭 패널은 `keepMounted` 기본 꺼짐이라 안 보이는 탭을 내림)
- 무엇이 깨지나: 수집 실행 → «수집 현황» 탭(또는 다른 메뉴)으로 갔다가 돌아오면 구독 관리가 새로 마운트되어 «일봉 수집 중…» 이 사라지고 «작업» 이 다시 활성입니다. 같은 수집을 또 실행하면 POST 가 두 번 나갑니다(서버는 동기 처리라 첫 요청은 계속 돎). 첫 요청의 결과(성공·실패 건수)도 내려간 컴포넌트에 떨어져 어디에도 안 보입니다. §2 5항·§4 «실행 중 비활성» 이 화면 이동 한 번으로 풀립니다. 일봉은 upsert 라 데이터 누적은 없지만(§8 4행), 전체 이력 수집을 두 번 동시에 돌리는 부하와 결과 소실은 남습니다. 카탈로그 동기화도 같은 구조.
- 재현 조건: pykrx 선택 → «작업 → 일봉 일괄 수집 → 수집 실행» → 응답 전 탭 «수집 현황» → «구독 관리» → 다시 실행.
- 회귀 여부: 아님(새 기능).
- 확신: 높음.
- 증거: 임시 시험 Q2 — 돌아온 뒤 «일봉 수집 중…» 줄 없음, 변경 요청 `POST /api-quant/collect/daily` 2건.
- 근거 조항: step-6 §2 5항·§4 6행(«실행 중 비활성»), `label:required-state-not-designed`(실행 중 상태를 내려갈 수 있는 곳에 둠).

### F3. 일봉 수집이 HTTP 504(게이트웨이 시간 초과)면 «요청 실패» 로 단정 — should-fix

- 위치: `frontend/trading-web/src/features/subscription-manager/use-catalog-actions.ts:84-87`(`kind === "network"` 만 «결과 확인 필요», 나머지는 실패 토스트)
- 무엇이 깨지나: 전체 이력 수집은 오래 걸리고(§8 4행) 서버는 동기 응답이라, 앞단 프록시(배포 환경의 역방향 프록시 등)가 먼저 504·502 를 돌려주면 quant-worker 는 계속 수집 중인데 화면은 «요청 실패: 서버에 문제가 생겼습니다» 로 끝납니다. §2 5항은 «시간 초과 시 실패로 단정하지 않는다(GL7 과 같은 꼴)» 이고, 같은 꼴인 주문 화면은 500·502·504 를 «접수 확인 중» 으로 다룹니다(`features/order-form/order-form.test.tsx:423`). 사용자는 실패로 알고 다시 돌려 F2 의 중복 실행으로 이어집니다.
- 재현 조건: `/api-quant/collect/daily` 가 504 를 돌려줌.
- 회귀 여부: 아님. 작성자 시험은 500 을 «요청 실패» 로 고정(`subscription-manager.test.tsx:648`) — 500 은 서버가 끝낸 실패로 볼 수 있으나 502·504 는 결과를 모르는 쪽입니다.
- 확신: 중간(개발 서버의 Vite 프록시는 기본 시간 제한이 없어 개발 중엔 안 나고, 배포 앞단 설정에 달림).
- 증거: 임시 시험 Q3 — 토스트 «요청 실패: 서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.», «결과 확인 필요» 줄 없음.
- 근거 조항: step-6 §2 5항(GL7 과 같은 꼴), `label:failure-or-absence-reported-as-value`(결과를 모르는 응답을 확정 실패로 보고).

### F4. 브로커에서 조회한 잔고가 «계좌·포지션에서 보기» 뒤 대사 E 에 넘어가지만 «조회 뒤 체결» 기준점은 안 넘어감 — should-fix

- 위치: `frontend/trading-web/src/features/broker-accounts/broker-account-row.tsx:20-29`(대사 훅 재사용), `features/reconciliation/use-reconciliation.ts:15,19,30`(`gcTime: 0` 이지만 같은 커밋에서 새 관찰자가 붙어 캐시가 살아남음, 체결 기준점 `baselineCount` 는 훅 인스턴스마다 `null` 로 시작)
- 무엇이 깨지나: 브로커 화면에서 «조회» → «계좌·포지션에서 보기» 를 누르면 대사 E 가 요청 없이 브로커에서 받은 결과를 그대로 보입니다(§4 «대사 E 와 키 공유» 의 의도대로). 그런데 E 의 «조회 뒤 체결이 있었음» 안내(EDGE-08)는 E 안에서 «조회» 를 눌렀을 때만 기준점이 잡혀, 브로커 조회와 이동 사이(또는 이동 뒤)에 체결이 들어와도 안내가 뜨지 않습니다. 옛 잔고로 대사 불일치를 판단하게 됩니다. `use-reconciliation.ts:8` 주석의 «보는 동안만 보관해 옛 결과가 남지 않게 함» 과도 어긋납니다.
- 재현 조건: 브로커 «조회» 완료 → 체결 수신 → «계좌·포지션에서 보기».
- 회귀 여부: 예(새 경로가 step-4 대사 E 의 EDGE-08 보장을 약하게 함). 브로커 경유 이전에는 E 의 결과가 항상 E 의 «조회» 로만 생겼습니다.
- 확신: 넘어감 자체는 높음(실행 확인), 안내 누락은 코드 근거로 높음(체결 스트림 주입은 임시 시험에서 안 함).
- 증거: 임시 시험 B3 — 이동 뒤 «원장 대사» 영역에 «조회 시각 2026-11-15 01:05:06» 표시, 잔고 요청 수 1(이동 뒤 추가 요청 0). 기준점은 `use-reconciliation.ts:19` `useState<number | null>(null)`, `:30` `baselineCount !== null && …`.
- 근거 조항: feature-spec EDGE-08(`use-reconciliation.ts:18` 주석), `label:required-state-not-designed`(공유 키의 결과에 기준점이 같이 저장되지 않음).

### F5. 구독 성공 직후 목록 다시 받기가 끝나기 전에 «구독» 이 다시 눌려 두 번째 POST — nit

- 위치: `frontend/trading-web/src/features/subscription-manager/use-subscription-change.ts:33-38,50-60`(무효화를 기다리지 않고 `finally` 에서 바로 요청 중 표시를 품), 같은 이유로 소스를 바꿨다 돌아오면 패널이 새로 마운트되어 요청 중 집합도 비워짐(`subscription-manager.tsx:31` `key`)
- 무엇이 깨지나: 응답 직후부터 목록 재요청이 끝날 때까지 그 행은 여전히 «미구독»·«구독» 활성이라 다시 누르면 POST 가 한 번 더 나갑니다. 서버가 멱등(`already_*`)이라 상태 누적은 없고 «구독했습니다» 토스트가 한 번 더 뜰 뿐입니다. §4 «연타 POST 1» 은 «요청 중» 동안만 성립합니다.
- 재현 조건: 구독 응답은 빠르고 목록 재요청이 느릴 때 같은 행을 다시 누름.
- 회귀 여부: 아님. 확신: 높음.
- 증거: 임시 시험 Q4 — 성공 뒤 버튼 `disabled=false`, 변경 요청 `POST /api/kis/ws/subscriptions` 2건.
- 근거 조항: step-6 §2 4항·§4 5행(연타 POST 1), `label:gate-skipped-on-some-path`.

### F6. 수집 현황 «마지막 갱신» 이 가장 최근에 성공한 요청 하나의 시각 — nit

- 위치: `frontend/trading-web/src/features/collector-health/use-collector-health.ts:22-25,57`
- 무엇이 깨지나: 호가 수신(ingest-health)만 계속 실패해도 다른 줄이 성공하면 머리 줄은 방금 갱신으로 보입니다. 실패한 줄에는 따로 오류 줄·«마지막 갱신» 이 붙어(`kis-source-card.tsx:18-23` `staleSince`) 정보는 남으므로 사소. 같은 줄의 «마지막 수신 (N초 전)» 경과 값도 폴링 실패 중엔 받은 때 값에 고정됩니다(`kis-source-card.tsx:107-110`).
- 회귀 여부: 아님. 확신: 높음(코드 근거, 실행 안 함).
- 근거 조항: step-6 §4 4행(폴링 실패는 값 유지 + 오류 줄) — 기준은 지킴, 머리 줄 뜻만 넓음. `label:metric-measures-wrong-scope`.

### F7. 결과를 모르는 다른 경우도 «요청 실패» 로 끝남 — nit

- 위치: `use-catalog-actions.ts:86-87`(200 이지만 응답 모양이 다르면 `kind: "decode"` → 실패 토스트, 서버는 수집을 끝낸 뒤임), `:70-75`(카탈로그 동기화는 제한 시간·«결과 확인 필요» 없이 연결 오류도 실패), `use-subscription-change.ts:45-47`(구독 변경의 연결 오류·모양 이상도 실패 문구)
- 무엇이 깨지나: 셋 다 서버가 처리했을 수 있는데 «요청 실패» 로 보입니다. 모두 멱등(upsert·`already_*`)이라 다시 해도 누적은 없어 사소.
- 회귀 여부: 아님. 확신: 높음(코드 근거).
- 근거 조항: step-6 §2 5항의 «실패로 단정하지 않음» 을 일봉 network 에만 적용. `label:failure-or-absence-reported-as-value`.

## 3. 엣지 사냥 결과 (문제 없음 포함)

| 엣지 | 판정 | 근거 |
|---|---|---|
| 구독 연타(같은 tick) | 통과 | 작성자 시험 `subscription-manager.test.tsx:359` 이 기준선 실행에서 통과. 응답 뒤 창은 F5 |
| 소스 전환 중 늦은 응답 | 통과 | 키에 `scopeKey` 포함(`query-keys.ts:12-14`), 패널 `key` 로 재마운트, 작성자 시험 `:674` 통과. 늦게 끝난 구독 토스트는 이름(label)이 붙어 다른 소스 화면에 떠도 무엇인지 보임 |
| 해지 확인 우회 | 통과 | DELETE 경로는 `confirmUnsubscribe` 하나(`source-panel.tsx:56-60`), 카탈로그 표엔 해지 버튼 없음(`catalog-table.tsx:36`). 대화상자 열릴 때 포커스는 «닫기»라 Enter 두 번으로도 확인 안 됨(임시 시험 Q5, DELETE 0) |
| 서버 200 + 거절 status | 통과 | collector 의 상태 문자열 전수(`added`·`already_added`·`already_exists`·`removed`·`already_removed`·`not_found`·`not_in_catalog`·`limit_exceeded`·`invalid_*`)를 grep 으로 대조 — 성공 목록 밖은 모두 실패, 모르는 값도 실패(`change-outcome.ts:28-31`). 동기화는 서버가 `synced` 만 씀 |
| 카탈로그 모양 이상 | 통과 | 항목 필드·`items`·개수 필드 모두 검사(`subscription-sources.ts:156-162`), KIS 카탈로그 백엔드 필드(`KrSymbol` symbol·name·market)가 non-null 이라 정상 응답을 거부할 일 없음 |
| 일봉 수집 시간 초과·중복 실행 | 문제 | network·제한 시간은 «결과 확인 필요»(작성자 시험 통과). 504 는 F3, 중복 실행은 F2 |
| KIS 잔고 자동 요청 | 통과 | `enabled: false` — 셸 «데이터 새로고침»(전체 무효화)·창 포커스에도 요청 0(B1), 조회 뒤 전체 무효화에도 추가 요청 0(B2) |
| 계좌 전환 | 부분 | 행마다 계좌별 키라 섞이지 않음(작성자 EDGE-03 시험). 브로커 → 대사 E 이동은 F4 |
| 폴링 실패 중 값 유지 | 통과(nit) | 줄마다 `staleSince` + 오류 줄(작성자 시험). 머리 줄 뜻은 F6 |
| 계좌번호 마스킹 경계 | 통과 | `mask.ts:2` 는 ASCII 숫자 `NN NNNN NN-NN` 만 부분 표시, 그 밖(하이픈 없음·자리 수 다름·전각 숫자·공백)은 `********`. 백엔드는 `a-b` 어떤 꼴이든 받지만(`KisAccountBalanceAdapter.kt:113-118`) 화면은 닫힌 쪽으로 가림 |
| 비밀값 노출 | 통과 | 브로커 화면 입력 요소 0·키·토큰 글자 없음(작성자 시험), 앱키·시크릿은 서버 헤더에서만 씀. 새 디코더가 받는 필드에 비밀값 없음 |
| 공유 디코더 회귀 | 통과 | `KisWsHealth` 에 더한 `lastConnectedAt`·`reconnectAttempts`(내비 점·홈도 씀), `KisBalance` 에 더한 `cashBalance`·`marketValue`(대사 E 도 씀)는 백엔드 DTO 에서 non-null(`WsHealthSnapshotResponse`, `KisAccountBalanceResult`) |

## 4. 요약

- 결론: blocker 0 · should-fix 4 · nit 3. §4 완료 기준은 작성자 시험 범위 안에서는 지켜지지만, 시험 fixture 가 보지 않는 조건에서 네 군데가 깨집니다.
- 고칠 것(추천 순):
  1. F2 일봉 수집·동기화 실행 중 상태가 탭 전환에 사라짐 → 중복 실행·결과 소실(실행 확인).
  2. F1 KIS 기본 모드가 기본 설정에서 live(실행 확인).
  3. F4 브로커 조회 결과가 대사 E 로 넘어가며 체결 기준점이 빠짐(넘어감은 실행 확인, 안내 누락은 코드 근거).
  4. F3 504 를 확정 실패로 표시(배포 앞단에 달려 확신 중간).
- 사소: F5 성공 직후 재클릭 POST 2건(서버 멱등), F6 «마지막 갱신» 범위, F7 결과 모름을 실패로 표시(모두 멱등 작업).
- 손대지 않은 것: 실제 백엔드·브라우저 조작(드롭다운·좁은 폭·다크)은 실행 안 함(step-6 §8 10행과 같은 한계). 체결 스트림을 주입한 EDGE-08 시험은 안 돌림.
- 고침은 Maker 몫입니다. 발견 사항의 기록 위치는 부모 세션이 정합니다.
