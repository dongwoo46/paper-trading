# step-6 재리뷰 1회차 — QA(P08)

- 범위: 앞 회차 막음 행 P08(원본 qa.md F4) 하나와, 그 고침 때문에 새로 생긴 결함만 봄. 새로 훑지 않음.
- 대상: 미커밋 worktree `/Users/dongwoo/Desktop/paper-trading/.worktrees/trading-web-shadcn-rebuild`, Node 26.0.0, vitest 4.1.12.
- 코드·시험 수정 없음. 임시 시험·변이체는 scratchpad 에만 둠(아래 «증거»).

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 원 ID | 근거 조항 |
|---|---|---|---|---|---|---|---|---|
| P08 | frontend/trading-web/src/features/reconciliation/use-reconciliation.ts:9,20-25,45-48 | 고쳐졌습니다. «조회를 시작한 때 받은 체결 수» 가 조회 결과와 한 값(`{balance, executionCountAtFetch}`)으로 캐시에 들어가, 같은 키를 보는 어느 화면에서도 기준점이 결과와 같이 넘어갑니다. 브로커 → 대사 E, 대사 E → 브로커 두 방향 모두 안내가 뜨는 것을 확인했습니다 | 고침 | 이 변경 | QA | 아님(step-4 대사 시험 13/13 통과, «다시 대사하면 표시가 사라진다» 3회 연속 통과) | P08(F4) | label:stale-indicator |
| R1-Q1 | frontend/trading-web/src/features/broker-accounts/broker-account-row.tsx:103,114 · features/reconciliation/use-reconciliation.ts:36,47 | 브로커 행에서 «다시 조회» 가 실패하면 옛 잔고 값은 그대로 남는데 «조회 뒤 체결 발생, 다시 조회 필요» 안내는 사라지고, 그 뒤에 체결이 더 와도 다시 뜨지 않습니다. 누른 때의 결과 시각(`supersededAt`)이 실패한 뒤에도 그대로 남아서입니다. 고치기 전 판(기준점 = 누른 때 체결 수)에서는 누른 뒤 온 체결에 안내가 떴습니다. 작성자 기록 §8 14행의 «step-4 와 같은 동작» 은 대사 E 에만 맞습니다(E 는 실패하면 표를 숨겨 옛 값이 안 보임). 브로커 행에는 «조회 실패» 배지와 오류 줄이 함께 떠서 값이 새것으로 보이지는 않습니다 | nit | 이 변경(P08 고침) | QA | 예(고치기 전 판보다 안내가 덜 뜸) | P08 | label:gate-skipped-on-some-path · label:doc-claim-contradicts-code |

## 근거

### P08 — 고침 판정

- 원인과 고친 자리가 맞습니다. 고치기 전(`git show HEAD:…/use-reconciliation.ts`)에는 기준점이 화면마다 `useState<number | null>(null)` 이어서 새로 붙은 화면에서는 비어 있었습니다. 지금은 `queryFn` 이 시작할 때 `latestCount.current` 를 읽어 결과와 같이 캐시에 넣고(`:22-25`), 판정은 그 캐시 값과 비교합니다(`:45-48`). 두 소비자(`broker-account-row.tsx:23`, `reconciliation-region.tsx:30`)는 모두 `balance` 로 읽습니다.
- 같은 종류(label:stale-indicator)를 전부 찾았는지: 체결 수를 쓰는 곳은 `use-reconciliation.ts` 하나뿐이고(`src` 안 `useExecutionCount`·`executionCount` 검색, 시험 파일 제외), 화면 상태에 기준점을 두는 다른 `useState<number | null>` 은 `selected-account-provider.tsx:39`(선택 계좌 저장값, 기준점 아님)뿐입니다. 빠진 형은 없습니다.
- 형마다 시험 행: `shared-balance-baseline.test.tsx` 7건(두 방향 이동, 브로커 행 안내, 다시 조회하면 사라짐, 조회 전 체결, 이동 전 체결 없음, 조회 중 체결). 실패 경로 형은 없고, 그 빈칸이 R1-Q1 입니다.
- 시험이 회귀를 잡는지(변이): 고치기 전 판 훅(소비자 계약 `balance` 만 맞춘 사본)을 Vite 모듈 바꿔치기로 끼워 같은 시험 파일을 돌리면 **7건 중 2건 실패**합니다(브로커 → 대사 E, 대사 E → 브로커). 원본 파일은 손대지 않았습니다. 나머지 5건은 고치기 전에도 통과하는 회귀 방지 행입니다. 작성자 기록의 «Red 4건» 은 브로커 행 안내가 아직 없던 시점의 수라 숫자가 다를 수 있습니다. 판정에는 영향이 없습니다.
- step-4 대사 동작 회귀 없음: `reconciliation.test.tsx` 13/13 통과. 작성자가 흔들렸다고 기록한 «대사 전에 온 체결은 표시하지 않고, 다시 대사하면 표시가 사라진다» 를 단독으로 3회 돌려 3회 모두 통과했습니다. 임시 시험 Q3(다시 대사를 누른 직후, 응답 전에 안내가 바로 숨음)도 통과했습니다.
- 화면을 오가며 지워지는지(임시 시험 Q2): 브로커 조회 → 체결 → 대사 E(안내 뜸) → E 에서 다시 대사(안내 사라짐) → 브로커로 돌아옴(안내 없음). 통과했습니다.
- 확인했지만 행으로 올리지 않은 것: `latestCount` 는 `useEffect` 로 갱신됩니다(`:16-18`). 그래서 체결 렌더의 effect 가 끝나기 전에 누르면 기준점이 한 칸 옛것이 될 수 있습니다. 이때 생기는 오차는 안내가 «더 뜨는» 쪽(보수적)이라 안내가 빠지는 일은 없습니다. 코드로만 판단했고 실행으로 재현하지는 않았습니다.

### R1-Q1 — 증거

- 임시 시험 Q1(브로커: 조회 성공 → 체결 → 안내 뜸 확인 → «다시 조회» 500 → 체결 한 번 더):
  - 지금 코드: `calls=2 oldValueShown=true noticeShown=false`
  - 고치기 전 판 변이체: `calls=2 oldValueShown=true noticeShown=true`
- 원인: `run()` 이 `setSupersededAt(query.dataUpdatedAt)` 을 하고(`:36`), 실패하면 `dataUpdatedAt` 이 바뀌지 않아 `query.dataUpdatedAt !== supersededAt` 이 계속 거짓입니다(`:47`). 브로커 행은 `BalanceCells` 가 실패와 상관없이 `balance` 를 그립니다(`broker-account-row.tsx:103`).
- 등급을 nit 으로 둔 이유: 같은 행에 «조회 실패» 배지와 오류 줄(`:66`, `:107-113`)이 떠서, 사용자가 옛 값을 새 값으로 잘못 볼 위험은 낮습니다. 빠지는 것은 «그 사이 체결이 있었다» 는 추가 정보뿐입니다.
- 근거 어휘: 앞 회차의 `label:stale-indicator` 는 devkit `docs/findings/promotion/vocab.json` 에 없는 말입니다(P08 행은 원래 표기를 그대로 둠). 새 행은 어휘 안의 말로 적었습니다 — 실패한 경로에서만 안내 판정이 빠짐(`gate-skipped-on-some-path`), 기록 «step-4 와 같은 동작» 이 브로커 행 코드와 어긋남(`doc-claim-contradicts-code`).

## 증거(실행 기록)

| 무엇 | 명령 | 종료 코드 · 결과 |
|---|---|---|
| 새 시험 | `npx vitest run src/features/reconciliation/shared-balance-baseline.test.tsx` | 0 · 7 통과 |
| step-4 대사 시험 | `npx vitest run src/features/reconciliation/reconciliation.test.tsx` | 0 · 13 통과 |
| 흔들렸던 행 3회 | 같은 파일 `-t "다시 대사하면"` × 3 | 0 · 0 · 0(매번 1 통과) |
| 브로커 화면 시험 | `npx vitest run src/pages/broker/broker-page.test.tsx` | 0 · 29 통과 |
| 변이(고치기 전 판 훅) | `MUTANT=1 INC=…/shared-balance-baseline.test.tsx npx vitest run --config <scratch>/vitest.config.ts` | 1 · 2 실패 / 5 통과 |
| 임시 시험 Q1~Q3(지금 코드) | `npx vitest run --config <scratch>/vitest.config.ts` | 0 · 3 통과(Q1 은 관찰 출력) |
| 임시 시험 Q1~Q3(변이체) | 위 + `MUTANT=1` | 1 · Q2 실패(예상대로), Q1 관찰값이 다름 |
| 원본 무변경 | `git diff --numstat -- …/use-reconciliation.ts …/reconciliation-region.tsx` | 작성자 diff(26/8, 4/4) 그대로, 이번 리뷰의 편집 0 |

- scratch 위치: `/private/tmp/claude-501/-Users-dongwoo-Desktop-paper-trading/9f4021a5-9067-4b5b-aa20-58e526d1bfff/scratchpad/rr1/`(`vitest.config.ts` · `old-use-reconciliation.ts` · `rr1.test.tsx` · `*.log`)
- 전체 스위트는 다시 돌리지 않았습니다(지시대로). build·eslint·전체 1210 통과는 작성자 증거입니다.

## 요약

- P08 은 고침입니다. 기준점이 결과와 함께 캐시에 가서 두 방향 이동 모두 안내가 뜨고, 새 시험 2건이 고치기 전 판에서 실패해 회귀를 잡습니다. step-4 대사 동작(«다시 대사하면 안내가 사라짐» 포함) 회귀는 없습니다.
- 고침 때문에 새로 생긴 결함은 nit 1건(R1-Q1)입니다. 브로커 행에서 다시 조회가 실패하면 옛 값은 남는데 체결 안내가 숨습니다. 이 형을 다루는 시험 행이 없고, 작성자 기록의 «step-4 와 같은 동작» 도 브로커 행에는 맞지 않습니다.
- 막음(blocker) 행은 없습니다.
