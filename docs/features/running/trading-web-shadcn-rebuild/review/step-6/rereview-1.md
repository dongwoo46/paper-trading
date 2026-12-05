# step-6 재리뷰 1회차 (막음 행만, 2026-11-16)

> 대상: 수정 회차 1 뒤 미커밋 변경분. 앞 회차 표 [panel.md](./panel.md). 막았던 행을 낸 리뷰어만 다시 봄: P08 = QA([rereview-1-qa.md](./rereview-1-qa.md)), P03 = 코드([rereview-1-code.md](./rereview-1-code.md)). 브랜치 리뷰어 상한은 사람이 «한 회차 더» 로 승인(2026-11-16).
> 작성자 시험 증거: 메인 세션 Node 26 build 0, eslint 0, `tsc -p tsconfig.app.json` 0, 79개 파일 1210 통과.
> 경로 기준 `frontend/trading-web/src/`.

## 지난 지적

| 지난 ID | 판정 | 근거 |
|---|---|---|
| P08 | 고침 | QA: features/reconciliation/use-reconciliation.ts:20 기준점(조회 시작 때 체결 수)이 조회 결과와 한 값으로 캐시에 들어가 두 방향 이동 모두 안내가 뜸. 같은 종류 형 없음, step-4 대사 시험 13/13·흔들렸던 행 3회 통과, 고치기 전 판 훅으로 새 시험 7건 중 2건 실패 확인 |
| P03 | 고침 | 코드: features/subscription-manager/subscription-manager.tsx:13 전용 토스트 영역이 없어지고 구독·동기화·수집 결과가 `useToastPush` 로 체결과 한 스택에 쌓임, 시험 파일 밖 고정 위치·`aria-live` 영역은 toast-region.tsx:24 하나뿐(grep), subscription-manager.test.tsx:649-674 가 확인 |

## 이번 회차 새 지적

| ID | file:line | 무엇이 틀렸나 | 등급 | 출처 | 리뷰어 | 회귀 | 근거 조항 |
|---|---|---|---|---|---|---|---|
| R1-C1 | features/execution-stream/execution-toast.ts:52 | 최대 5개를 체결과 구독 결과가 나눠 써 구독 5건 연속이면 체결 토스트가 4.5초 전에 밀림(리뷰어 회귀 판정: 수정 전엔 체결끼리만 5칸) | nit | 이 변경 | 코드 | 예 | label:required-state-not-designed |
| R1-C2 | features/execution-stream/toast-region.tsx:44 | 구독 결과도 «체결 알림» 영역에 쌓이고 닫기 단추 이름이 «체결 알림 닫기» | nit | 이 변경 | 코드 | 아니오 | FE30 |
| R1-Q1 | features/broker-accounts/broker-account-row.tsx:103 | 브로커 행 «다시 조회» 가 실패하면 옛 잔고는 남는데 «조회 뒤 체결 발생» 안내가 사라지고 다시 뜨지 않음(`supersededAt` 이 실패 뒤에도 남음), 시험 행 없음 | nit | 이 변경 | QA | 아니오 | label:gate-skipped-on-some-path |
