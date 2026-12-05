# step-4 리뷰 패널 재리뷰 2회차 (spec-review · 재리뷰 모드)

- 범위: HEAD `498543c` 대비 미커밋 변경 중 `frontend/trading-web/src/features/order-form/`(order-attempt-store.ts·test, use-order-submit.ts, use-order-form.ts, needs-check-notice.tsx, order-form.tsx·test, order-confirm-dialog.tsx), feature-spec EDGE-01, screen-spec-v3 §6 8행, steps/step-4.md §8. 판정 행은 L1·R2-01·R2-02.
- 앞 회차 입력: `review/panel.md`(1회차), `review/panel-rereview-1.md`(2회차: L1 안 고침, 막음 R2-01, nit R2-02). 고침 보고: maker-step4-fix2.md(묶음 1·2).
- 실행한 확인(Node 26.0.0, 단독): `vitest run order-attempt-store.test.ts` 33 통과, `vitest run order-form.test.tsx` 45 통과. 전체 스위트는 돌리지 않음(작성자 증거: build 0·lint 0·Node 26·Node 20.19.0 56파일 764 통과, 재실행 안 함).
- 실행 못 한 확인: 변이 실행. 읽기 전용이라 소스를 바꿀 수 없음. R3-01·R3-02 의 «고쳐도 시험이 통과함»은 단언을 읽어 정적으로 추론. Node 20 단독 실행은 하지 않음.
- 기록: 리뷰어 훅이 작업 폴더 쓰기를 막아 메인 세션이 리뷰어 응답 전문을 그대로 옮김. LSP 가 worktree 를 색인하지 않아(참조 0건) 심볼 검색은 grep 으로 함.
- 범위 밖으로 연 파일과 사유:
  - `docs/features/running/trading-web-shadcn-rebuild/open-questions.md` 49행(grep) — 횟수 3 이 사람 결정인지 Maker 가정인지(FLAG-22)
  - `frontend/trading-web/src/shared/api/query-keys.ts:23-29` — accountLedgerKeys 가 무엇을 무효화하는지(R3-03)
  - `frontend/trading-web/src/` 의 refetchInterval grep, `features/selected-account/use-account-query.ts`(grep) — 계좌 상세·포지션이 주기적으로 다시 받는지(R3-03 등급)
  - `frontend/trading-web/src/` 의 abandon·stop·orderAttemptStore 호출처 grep — 저장소를 버리거나 멈추는 길이 저장소 밖에 더 있는지
  - devkit `rules/dev-team/tests.md`·`docs/findings/promotion/vocab.json` — 근거 조항 문구

## 지난 막음 행 판정

| 지난 ID | 판정 | 근거 |
|---|---|---|
| L1 | 고침 | 지난 회차의 남은 사유(R2-01)가 풀림(아래 행). 처음 전송의 분류는 그대로: 처음 받은 4xx 만 거절(`order-attempt-store.ts:151`), 연결 실패·5xx·시간 초과·2xx 해독 실패는 «접수 확인 중» + 같은 키 재전송(:155-160). 시험 유지: `order-form.test.tsx:423`(500·502·504 → 확정), `:575`(처음 400 은 잠그지 않음), `order-attempt-store.test.ts:205`(검증 4xx 거절). 단독 실행 통과. |
| R2-01 | 고침 | 상태 전환표 전체를 훑음. 1. rejected 로 가는 길은 `:151` 하나이고 `!wasUnknown` 일 때만. wasUnknown 은 :159 에서 true 가 되고 새 시도(:84)에서만 false 라, 모름을 거친 시도는 rejected 로 갈 수 없음. 2. 새 키·초기화: submit(:71)·clear(:104)·clearSettled(:109)는 isActive(:66, needsCheck 포함)면 거부. 시도를 버리는 길은 abandon(:95, needsCheck 일 때만) → startNewOrder(`use-order-form.ts:88`, 저장소 밖 호출처는 이것뿐) → «그래도 새 주문 작성»(`needs-check-notice.tsx:42`, 경고 단계에서만 보임) 하나. 3. needsCheck 는 한 번 되면 유지(:158)되고 재전송은 계속(:160), 2xx 가 오면 확정(:139). 4. 늦게 온 옛 응답: 시도 번호 비교(:164)로 handleConfirmed(:135)·handleFailure(:149)가 버려진 시도를 되살리지 않음. abandon 은 타이머를 멈춤(:96). 5. Esc·돌아가기: needsCheck 에서는 대화상자가 닫혀 있고(`use-order-form.ts:48`) «주문 확인»·«초기화»가 잠김(`order-form.tsx:63·66`, isBusy 에 needsCheck 포함 :70). 6. 계좌 왕복·화면 이동: 저장소는 QueryClient 에 붙어 남고, 다시 열려도 clearSettled 가 진행 중 시도를 지우지 않음. 시험 고정(단독 실행 통과): store `:326`(500→400 도 unconfirmed, 내용을 바꿔도 제출 거부, 키 1) · `:343`(400 2번 뒤 2xx 로 확정) · `:359`(연결 실패 뒤 4xx) · `:376`(해독 실패 뒤 4xx) · `:386`(4xx 3번 → needsCheck, 제출·초기화 거부, 재전송 계속, 키 1) · `:405`(연속이 끊기면 아님) · `:415`(해독 실패 3번) · `:428`(needsCheck 중 2xx 확정) · `:443`(abandon 은 needsCheck 에서만, 옛 재전송 멈춤, 새 키 1개) · `:480`·`:497`(버린 뒤 늦은 응답), form `:622`·`:633`·`:645`·`:658`·`:669`(경고를 거쳐야만 버림)·`:692`(경고 취소)·`:705`(계좌 왕복). 남은 시험 빈칸은 R3-01·R3-02. |
| R2-02 | 고침 | `feature-spec.md:142` EDGE-01 이 «폼이 열릴 때·초기화 때·확정 때 + 처음부터 받은 4xx 뒤 내용을 바꿀 때 새 키, 모른 적 있는 시도는 새 키 없음, 경고 뒤 «새 주문 작성» 만 예외» 로 바뀜. 코드(`order-attempt-store.ts:74-75`, abandon :95)와 `screen-spec-v3.md` §6 8행(:132)이 같은 내용. 두 기준 문서의 어긋남이 풀림. |

## 고침이 만든 문제

| ID | file:line | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 |
|---|---|---|---|---|---|---|
| R3-01 | frontend/trading-web/src/features/order-form/order-attempt-store.test.ts:497 | TT8 | «버린 시도의 늦은 응답» 시험 2개(:480·:497)는 버린 직후 저장소가 null 일 때만 응답을 돌려줌. 경고 뒤 새 주문을 낸 상태(새 시도가 지금 시도)에서 옛 키의 2xx·4xx 가 늦게 오는 경로는 시험이 없음. :443·form :669 는 버리는 시점에 진행 중인 요청이 없음. 그래서 `isCurrent`(:164)를 «attempt !== null» 로 바꿔도 모든 시험이 통과함(정적 추론, 변이 실행 못 함). 그렇게 망가지면 옛 주문의 2xx 가 새 시도를 옛 주문 번호로 «접수되었습니다» 확정하고, 새 키 요청은 따로 접수될 수 있음. 지금 코드(시도 번호 비교)는 맞음. 시험 «버림 → 새 제출(sending) → 옛 응답 2xx → 새 시도는 sending 그대로·onConfirmed 0회» 추가 권함 | should-fix | 이번 수정 | 아니오 |
| R3-02 | frontend/trading-web/src/features/order-form/order-form.test.tsx:683 | TT8 | «그래도 새 주문 작성» 뒤에 «접수 여부 확인 필요» 가 없음·수량 칸이 비었음만 단언하고, 대화상자가 없다는 단언이 없음. 첫 제출은 열 때 시도 번호가 0 이고, 버리면 다시 0 이 됨. 대화상자 상태(pending)는 보내는 동안 남아 있으므로, `use-order-form.ts:48` 조건상 startNewOrder 의 `step.close()`(:90)가 빠지면 옛 주문 내용의 확인 대화상자가 다시 열림(옛 주문을 새 키로 «주문 접수»). 이 시험은 다음 단계 placeFilledOrder 가 «주문 확인» 으로 같은 값의 새 대화상자를 열어 통과할 것으로 보임(정적 추론). 버린 직후 `alertdialog` 없음 단언 추가 권함. 사람 결정 «그 시도를 버리고 폼을 비운다»(v3 §6 8행)를 고정하는 줄 | should-fix | 이번 수정 | 아니오 |
| R3-03 | frontend/trading-web/src/features/order-form/order-attempt-store.ts:136 | label:duplicated-logic-diverges | 버린 시도의 늦은 2xx 는 실제 접수인데도 `orders` 만 무효화함. 같은 저장소의 확정 경로(:142)는 accountLedgerKeys(주문·포지션·계좌 상세·계좌 카드, `query-keys.ts:23-29`)를 무효화함. step-4 §8 165행 «주문 성공 때는 이 계좌의 orders·positions·account-detail» 과도 다름. 계좌 상세·포지션은 주기 갱신이 없음(refetchInterval 은 open-orders·connection-status 에만 있음). 그래서 경고 뒤 새 주문을 쓰는 바로 그 폼의 주문 가능 한도(가용 예수금·매도 주문가능수량, L15)가 옛 주문의 홀드를 빼지 않은 값으로 남음. 시험 :497 은 orders 무효화만 단언해 좁은 동작을 고정함. 늦은 2xx 에도 accountLedgerKeys 를 무효화하길 권함 | should-fix | 이번 수정 | 아니오 |
| R3-04 | frontend/trading-web/src/features/order-form/order-attempt-store.ts:157 | label:doc-claim-contradicts-code | FLAG-22·step-4 §8 143행은 «모름 뒤 4xx·2xx 해독 실패가 이어서 3번이면». 그런데 첫 전송이 2xx 해독 실패면 그 해독 실패(=모름 자체)가 연속 1로 세어져, 모름 뒤 2번째 결과에서 확인 필요가 됨(store `:415`, form `:658` 이 «해독 실패 총 3번» 으로 고정). 첫 전송이 500 이면 모름 뒤 3번(store `:386`). 같은 문구가 두 길에서 다르게 셈. 안전 영향은 «새 주문 작성» 버튼이 3초 일찍 보이는 것뿐(잠금·재전송은 같음). 횟수 3 은 Maker 가정이라 셈법을 FLAG-22 에 한 줄 적거나 코드를 맞추면 됨 | nit | 이번 수정 | 아니오 |

## 부작용, 버그·장애 위험

1. 경고 뒤 새 주문을 낸 다음 옛 키 요청이 늦게 접수되면 폼에는 알림이 없음. 미체결 목록이 다시 받아 보일 때만 알 수 있음. v3 §6 8행은 폼 알림을 요구하지 않고 경고 문구가 이 위험을 미리 알리므로 명세 위반은 아님. 다만 R3-03 때문에 그 사이 한도 표시가 낡음.
2. «접수 여부 확인 필요» 에서도 재전송은 상한 없이 3초마다 계속됨. 앱이 떠 있는 동안 주문 화면 밖에서도 계속됨(FLAG-22 가정, 사람 결정 «재전송 유지»와 맞음). 첫 전송이 서버에 닿지 않았고 내용이 실제로 틀린 경우(예: 예수금 부족)는 사람이 «새 주문 작성» 을 누를 때까지 400 이 계속 반복됨.
3. 버리는 순간 이미 나가 있던 옛 요청은 취소되지 않음. 그 요청과 새 주문이 둘 다 접수될 수 있음(경고 문구 그대로, 사람 결정 범위 안).
4. 경고 단계(«그래도 새 주문 작성» 이 보이는 상태)는 화면 안 상태라 계좌를 갔다 오면 다시 «새 주문 작성» 부터 거쳐야 함. 안전한 쪽.
5. 앞 회차부터 남은 것: 새로고침하면 메모리의 키가 사라짐(L6 남은 부분), 취소 DELETE 가 모름을 실패로 보임(L7 후속). 이번 판정 행 밖.

## 병합 판정

병합 가능 — 막음 0건(L1·R2-01·R2-02 고침). R3-01~R3-03(should-fix)·R3-04(nit)는 후속 후보.

<!-- devkit:standard-list hex:7b22636861696e223a22646f63732f66656174757265732f72756e6e696e672f74726164696e672d7765622d73686164636e2d72656275696c642f7265766965772f70616e656c2e6d64222c22726f756e6473223a7b2231223a7b226361757365223a22505220eab8b0eca48020ebb88ceb9e9cecb998eba5bc20eca095ed9598eca78020ebaabbed95a8287472756e6b20ed8c90eca09520ebb688eab08029222c2268656164223a2235323333316436353138363434386534386137653163633433343939613432663434333566336430227d2c2232223a7b226361757365223a22505220eab8b0eca48020ebb88ceb9e9cecb998eba5bc20eca095ed9598eca78020ebaabbed95a8287472756e6b20ed8c90eca09520ebb688eab08029222c2268656164223a2265656436343866383335383132383734393536366462623135366664636164333264386561666565227d2c2233223a7b226361757365223a22505220eab8b0eca48020ebb88ceb9e9cecb998eba5bc20eca095ed9598eca78020ebaabbed95a8287472756e6b20ed8c90eca09520ebb688eab08029222c2268656164223a2234393835343363373736396139656164303437393133653132323737303830343834393565656632227d7d7d -->
