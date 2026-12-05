# step-6 재리뷰 1 — 코드 리뷰(P03)

- 모드: 재리뷰입니다. 앞 회차에 막았던 행 P03 과, 그 고침 때문에 생긴 회귀만 봅니다. 프로필은 consumer 입니다(rule-pointer `--list` 결과).
- 규칙 목록(`--list`): `rules/dev-team/ui-common.md`(FE1~FE42·AE24·EC1), `always:dev-team` 입니다. diffChecks 0행이고, broken·appliesTo·repo 행은 없습니다.
- 넘겨받은 세 파일 밖에서 연 파일과 이유: `use-toast-list.ts`·`execution-toast.ts`(최대 5개 공유 판정), `app-providers.tsx`(provider 밖 호출 때 던지는지), `subscription-workspace.tsx`·`use-catalog-actions.ts`(grep 으로 찾은 `useToastPush` 두 번째 호출처), 시험 3개(`subscription-manager.test.tsx`·`toast-region.test.tsx`·`execution-stream-provider.test.tsx`, 고침 증거).
- 시험: 작성자 증거(메인 세션 Node 26 기준 build 0·eslint 0·79개 파일 1210 통과)를 그대로 썼고 다시 돌리지 않았습니다. 뮤테이션 렌즈는 재리뷰 범위 밖이라 돌리지 않았습니다.

## 판정 표

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 원 ID | 근거 조항 |
|---|---|---|---|---|---|---|---|---|
| P03 | features/subscription-manager/subscription-manager.tsx:13,21 · features/subscription-manager/subscription-workspace.tsx:25 · features/execution-stream/execution-stream-provider.tsx:56-59,68-72 | 앞 회차 지적: 구독 결과 토스트 영역이 체결 토스트 영역과 같은 자리에 겹쳐 체결 토스트를 가림. 고친 것 확인: 전용 영역을 지우고, provider 의 `push` 를 `useToastPush` 로 내보내 구독·동기화·수집 결과가 체결과 한 스택에 쌓임. 시험 파일을 뺀 src 안에서 고정 위치·`aria-live` 영역은 toast-region.tsx:24-26 하나뿐(grep 으로 확인). subscription-manager.test.tsx:649-674 가 «알림$» 영역이 1개임과 구독 결과·체결이 같은 스택에 함께 보임을 단언 | 고침 | 이 변경 | 코드 | 아니오 | S1 | label:required-state-not-designed |
| R1-C1 | features/execution-stream/execution-toast.ts:52 · features/execution-stream/use-toast-list.ts:27 · features/execution-stream/execution-stream-provider.tsx:56 | 상한 5개(`appendToast` 의 `slice(-MAX_TOASTS)`)를 체결과 구독 결과가 나눠 씀. 그래서 체결 토스트가 4.5초(`TOAST_LIFETIME_MS`)가 되기 전에 밀려 사라질 수 있음. 재현 꼴: 체결 1건이 들어온 직후 구독 관리에서 다른 종목 5개를 연달아 구독하면 결과 토스트 5개가 체결 토스트를 밀어냄. 반대로 체결이 몰리면 «구독했습니다» 가 곧바로 밀림. 작성자가 §8 15행 1항에 정한 것으로 기록했고, 토스트는 잠깐 떴다 사라지며 주문·포지션 무효화는 그대로라 nit. 고친다면 상한을 체결과 그 밖으로 나누거나, 넘칠 때 체결 톤이 아닌 것을 먼저 밀어냄 | nit | 이 변경(수정 회차 1) | 코드 | 예(체결 토스트가 체결이 아닌 알림에 밀림. 수정 전에는 체결끼리만 5칸을 씀) | - | label:required-state-not-designed |
| R1-C2 | features/execution-stream/toast-region.tsx:24,44 | 구독·동기화·수집 결과도 «체결 알림» 영역 안에 쌓이고, 닫기 단추 이름이 «체결 알림 닫기» 임. 그래서 화면 낭독기 사용자는 «구독했습니다» 알림을 닫을 때도 «체결 알림 닫기» 로 들음(이름이 내용보다 좁음). 작성자가 §8 15행 1항에 후속 nit 로 기록함. 안 바꾼 이유는 «step-3 시험 이름이 바뀜» 인데, 그 단언을 `devkit:test-change` 와 함께 바꾸면 되므로 미룰 사유는 못 됨. 고친다면 영역 «알림», 닫기 «알림 닫기»(또는 «{제목} 닫기») | nit | 이 변경(수정 회차 1) | 코드 | 아니오(체결 알림의 동작·이름은 그대로이고, 새로 들어온 알림의 이름만 틀림) | - | FE30 |

## 1. 규칙 준수

- FE30(접근성 이름): R1-C2.
- 그 밖의 ui-common 조항 위반은 없습니다. 기존 `useToastList`·`ToastRegion` 을 재사용했고(FE1), neutral 톤은 토큰(`text-foreground`)을 씁니다.
- always(주석은 명사형 한 줄): 새 주석 3줄(execution-stream-provider.tsx:67, toast-region.tsx:20, execution-toast.ts 의 neutral 설명)은 모두 명사형이라 위반이 없습니다.

## 2. 부작용

- R1-C1.
- `push` 는 `useCallback` 이고 의존하는 `dismiss` 도 안정적입니다. 그래서 컨텍스트 값이 바뀌지 않아 소비자가 다시 렌더되지 않고, SSE 도 다시 연결되지 않습니다(`useEffect` 의존에 `push` 가 있음). 체결 토스트 연결 동작에는 회귀가 없습니다.
- provider 밖에서 `useToastPush` 를 부르면 던집니다(execution-stream-provider.tsx:70). 앱에서는 `AppProviders`(app-providers.tsx:22)가 라우터 안의 모든 화면을 감싸므로 해당하지 않습니다. 조용히 대체하지 않고 실패하는 쪽이라 맞습니다.
- 동기화·수집 결과가 앱 스택에 올라가므로, `/collector` 를 떠난 뒤에 작업이 끝나도 결과 토스트가 보입니다. 전용 영역 시절에는 사라졌을 결과라 오히려 나아진 쪽이고 결함이 아닙니다.

## 3. 버그·장애 위험

- 해당 없음입니다. 체결 토스트 경로(SSE → `push` → `ToastRegion`)는 코드가 그대로이고, 바뀐 것은 Provider 한 겹과 neutral 톤 한 줄입니다. execution-stream-provider.test.tsx 의 단언(영역 이름·5개 상한·닫기)도 바뀌지 않았습니다.

## 병합 판정

P03 이 고쳐진 것을 확인했습니다. 새 blocker 0 · should-fix 0 · nit 2(R1-C1·R1-C2)이며, 둘 다 작성자가 §8 15행에 기록한 내용과 같습니다. 막을 행은 없습니다.
