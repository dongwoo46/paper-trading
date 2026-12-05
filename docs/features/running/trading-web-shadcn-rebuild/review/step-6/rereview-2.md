# step-6 재리뷰 2회차 — 코드 리뷰(R1-C1)

- 모드: 재리뷰입니다. 앞 회차 행 R1-C1 과, 그 고침 때문에 생긴 결함만 봅니다. 프로필은 consumer 입니다(rule-pointer `--list` 결과).
- 규칙 목록(`--list`, 수정 파일 6개): `rules/dev-team/common.md`·`rules/dev-team/ui-common.md`(FE1~FE42·AE24·EC1)·`rules/dev-team/tests.md`·`always:dev-team` 입니다. diffChecks 0행이고, broken·appliesTo·repo 행은 없습니다.
- 넘겨받은 범위 밖에서 연 파일과 이유: `toast-region.tsx`(동시 최대 10개가 화면에서 어떻게 쌓이는지), `subscription-manager.tsx`·`source-panel.tsx`·`use-catalog-actions.ts`·`use-subscription-change.ts`(grep, `notify` 가 의존 배열에 들어가는지 = `useCallback` 이 기능상 필요한지), `ui-common.md` FE31 원문, `screen-spec-v3.md` §2-7(grep, 상한 문구).
- 시험: 작성자 증거(메인 세션 Node 26 기준 build 0·eslint 0·79개 파일 1217 통과)를 그대로 썼고 다시 돌리지 않았습니다. 뮤테이션 렌즈는 재리뷰 범위 밖이라 돌리지 않았습니다. 화면 배치(R2-C1)는 jsdom 에 배치 계산이 없어 실제 브라우저로 그려 보지 못했습니다(확인 불가, 클래스 값으로 계산).
- 경로 기준 `frontend/trading-web/src/`.

## 지난 지적

| 지난 ID | 판정 | 근거 |
|---|---|---|
| R1-C1 | 고침 | 목록에서 한 종류가 다른 종류를 밀어내는 길은 다 막혔습니다. features/execution-stream/execution-toast.ts:59-64 `appendToast` 는 같은 종류 안에서만 가장 오래된 것을 빼고, 쌓인 순서는 그대로 둡니다. 알림을 넣는 길은 둘뿐입니다(grep): 체결 스트림 execution-stream-provider.tsx:46 과 `useToastPush` 의 execution-stream-provider.tsx:37 입니다. 체결 스트림은 정상·해석 실패 두 길 모두 `execution` 으로 찍습니다(execution-toast.ts:40,54). `useToastPush` 는 펼친 뒤에 `kind: "notice"` 를 찍고 `ToastContent` 타입에서 `kind` 가 빠져 있어, 화면이 체결 칸을 쓸 수 없습니다. 소비처 2곳(subscription-manager.tsx:13, subscription-workspace.tsx:25)도 모두 이 길입니다. 형마다 시험이 있습니다. 1. 알림이 체결을 밀어냄: execution-toast.test.ts:34, execution-stream-provider.test.tsx:125(4.5초 자동 닫힘 포함) 2. 체결이 알림을 밀어냄: execution-toast.test.ts:42, execution-stream-provider.test.tsx:141 3. 종류별로 따로 셈: execution-stream-provider.test.tsx:154 4. 섞인 순서 유지: execution-toast.test.ts:50 5. 해석 실패 안내도 체결 칸: execution-toast.test.ts:68. 체결끼리 5칸도 수정 전과 같습니다. 체결만 있는 목록은 늘 5개 이하라 넘치는 수가 0 또는 1이고, 결과가 `slice(-5)` 와 같습니다. 기존 화면 시험 execution-stream-provider.test.tsx:86-96 은 단언을 바꾸지 않고 통과합니다(작성자 증거). 기록 차이 하나: steps/step-6.md §5 12항은 «체결 5 + 알림 6 동시» 라고 적었지만 실제 시험은 체결 1 + 알림 6 입니다(execution-stream-provider.test.tsx:154-161). 판정에는 영향이 없습니다. 화면에서 다시 생길 수 있는 같은 꼴은 R2-C1 입니다 |

## 이번 회차 새 지적

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| R2-C1 | features/execution-stream/toast-region.tsx:26 | 종류마다 5칸이라 알림이 동시에 최대 10개입니다(§8 18행 1항). 그런데 영역(`fixed bottom-4 flex flex-col gap-2`)에 최대 높이·넘침 처리가 없습니다. 그래서 아래에 새로 쌓인 알림이 위의 오래된 알림을 화면 위쪽 밖으로 밀어내고, 그 닫기 단추에도 닿지 않습니다. 클래스로 계산한 높이는 체결 약 86px(3줄), 구독 결과 약 68px(2줄)입니다. 10개와 간격, 아래 여백을 합하면 약 858px 이라, 창 높이가 그보다 낮은 노트북 브라우저(1366×768·1280×800·1440×900)에서는 맨 위 1~2개가 잘립니다. 잘리는 것이 체결이면, 다른 종류 때문에 체결이 4.5초 전에 안 보이는 R1-C1 과 같은 꼴이 목록이 아니라 화면에서 다시 생깁니다. 수정 전 최대 5개(약 478px)는 화면 안에 들어왔습니다. nit 인 이유: 4.5초 안에 체결 약 5건과 구독 결과 3건 이상이 겹쳐야 하고, 자동 닫힘과 `aria-live` 낭독은 그대로입니다. 고친다면 영역의 최대 높이와 넘칠 때의 동작(스크롤 또는 화면 전체 상한)을 정하면 됩니다 | nit | 이 변경(수정 회차 2) | 코드 | 예(수정 전 최대 5개는 화면 안, 지금은 작은 화면에서 맨 위가 잘림) | label:required-state-not-designed |
| R2-C2 | features/execution-stream/execution-stream-provider.tsx:37 | 측정값 없이 `useCallback` 을 더했습니다(FE31: «측정 없이 `useCallback` 을 더하면 위반»). 소비처(`useSubscriptionChange`·`useCatalogActions`·`SourcePanel`)는 `notify` 를 의존 배열에 넣지 않아(grep) 기능상 필요하지 않습니다. 하는 일은 provider 가 다시 렌더될 때(연결 상태·체결 수·알림 목록이 바뀔 때) 컨텍스트 값이 바뀌어 구독 관리 화면이 다시 렌더되는 것을 막는 것뿐이라, 조항이 말하는 최적화에 해당합니다. 구조만 바꿔도 같은 효과가 납니다. 컨텍스트에는 이미 안정적인 `push`(use-toast-list.ts:23)를 그대로 두고, `useToastPush` 안에서 `kind: "notice"` 를 붙여 돌려주면 됩니다. 훅이 늘지 않고 컨텍스트 값도 바뀌지 않습니다. 작성자가 §8 18행 3항에 «사람 판단 필요» 로 짚었습니다 | nit | 이 변경(수정 회차 2) | 코드 | 아니오(동작은 같음) | FE31 |

## 1. 규칙 준수

- FE31(측정 먼저): R2-C2.
- always(주석은 명사형 한 줄): 새 주석 3줄(execution-toast.ts:8·20, execution-stream-provider.tsx:36)은 명사형이라 위반이 없습니다. 함수 40줄·중첩 3단계를 넘는 곳도 없습니다.
- tests(시험 먼저): 작성자 기록에 Red 7건과 변이 2건이 있습니다(§5 12항, 검증 표의 «수정 회차 2 — R1-C1» 행). 시험 쪽 바뀐 단언은 없고, toast-region.test.tsx 는 입력 객체에 `kind` 필드만 더했습니다.

## 2. 부작용

- R2-C1.
- 밀려난 알림의 타이머는 지우지 않아 4.5초 뒤 `dismiss(id)` 가 한 번 더 돕니다. 하지만 id 가 서로 달라 다른 알림에는 영향이 없고, 이 동작은 수정 전과 같습니다.
- `ToastContent` 모양이 바뀌지 않아(`kind` 는 빠진 채) 소비처 타입은 그대로입니다.

## 3. 버그·장애 위험

- 해당 없음입니다. 바뀐 것은 `appendToast` 의 넘침 계산과 `kind` 필드뿐이고, 모두 순수 함수와 타입입니다. StrictMode 에서 갱신 함수를 두 번 불러도 결과가 같습니다.

## 병합 판정

R1-C1 이 고쳐진 것을 확인했습니다. 새 blocker 0 · should-fix 0 · nit 2(R2-C1·R2-C2)이고, 둘 다 작성자가 §8 18행 1·3항에 짚은 지점에서 나왔습니다. 막을 행은 없습니다.
