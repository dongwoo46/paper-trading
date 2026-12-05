# step-4 리뷰 패널 재리뷰 1회차 (spec-review · 재리뷰 모드)

- 범위: HEAD `498543c` 대비 미커밋 변경. 판정 대상은 L1·L2 고침(maker 보고서 묶음 1·2). 묶음 3~5(L9·L13~L18)는 판정 행 밖이라, L1·L2 에 닿는 곳(order-form.tsx·order-draft.ts·preselected-symbol.ts)만 봄.
- 앞 회차 입력: `review/panel.md` 막음 행 L1·L2.
- fix-round-brief 한계: 커밋만 읽어 changedFiles 0. 읽기 범위는 maker 보고서의 바꾼 파일 + 브리핑 지목 자리(use-order-submit.ts·use-order-form.ts·symbol-picker.tsx)로 잡음. `test-suite-audit guards-fix`·`perturb` 도 커밋 기준이라 쓰지 못함.
- 실행 확인 못 함: 리뷰어 훅이 npx·cp·rsync 를 막아 시험 격리 실행·변이 사본 둘 다 못 함. 시험 고정 여부는 단언을 읽어 정적으로 대조. 작성자 증거(build 0·lint 0·Node 20 744 통과)는 재실행하지 않음.
- 기록: 리뷰어 훅이 작업 폴더 쓰기를 막아 메인 세션이 리뷰어 응답 전문을 그대로 옮김.
- 범위 밖으로 연 파일과 사유:
  - `frontend/trading-web/src/app/App.tsx` — 시도 저장소가 붙는 QueryClient 의 수명(화면 이동 뒤에도 시도가 남는지)
  - `frontend/trading-web/src/features/selected-account/selected-account-gate.tsx`(grep) — 계좌 전환 때 폼 재마운트 여부(확인 단계 상태가 다른 계좌로 넘어가는지)
  - `backend/trading-api/.../OrderCommandService.kt:48-93`·`GlobalExceptionHandler.kt`·`CommonApiExceptions.kt`(grep) — 4xx 가 «서버가 받지 않음» 을 뜻하는지(isDefiniteRejection 의 전제) 확인
  - devkit `rules/dev-team/failure-handling.md` — 근거 조항 문구

## 지난 막음 행 판정

| 지난 ID | 판정 | 근거 |
|---|---|---|
| L1 | 안 고침 | (리뷰어 원판정 «일부» — 판정 도구 어휘로 옮김) 적힌 경로는 고침. 분류: `orders.ts:112-116` 은 kind http 의 4xx(408·429 제외)만 거절, network·decode·5xx 는 모름. 시간 초과는 `http.ts:43-52` 가 kind network 로 끝냄(10초, `orders.ts:95·104`). 모름이면 `order-attempt-store.ts:105-113` 이 unconfirmed 로 두고 3초 뒤 같은 키·같은 본문 재전송(상한 없음). 새 키 경로: 진행 중 submit 거부(:57)·clear 무시(:71)·키 재사용은 거절 + 같은 서명일 때만(:60-61). 저장소는 모듈 단위 QueryClient(`App.tsx:7`)에 계좌별로 붙어(:116-127) 계좌 왕복(게이트 `key=selectedAccount.id` 재마운트)·화면 이동 뒤에도 남음. 폼은 입력·주문 확인·초기화를 잠금(`order-form.tsx:67-70·110`). Esc·돌아가기는 저장소의 지금 값으로 무시(`use-order-form.ts:55-57`, `order-confirm-dialog.tsx:49`). 시험 고정(단언 읽음): `order-form.test.tsx:423`(500·502·504) · `:444`(유실) · `:465`(2xx 해독 실패) · `:484`(계속 죽음·미체결 표시) · `:498`(504 뒤 계좌 왕복) · `:518`(유실 뒤 계좌 왕복, QA F2-A) · `:539`(제출 중 Esc, QA F2-B) · `:557`(같은 tick 연타) · `:575`(400 은 잠그지 않음), `order-attempt-store.test.ts:164·177`(진행 중 새 제출·초기화 거부). 각 시험이 키 집합 크기 1 과 잠금을 단언. 남은 것: 같은 결함 꼴이 재전송 4xx 전환에 남음(R2-01). |
| L2 | 고침 | 주문 대상을 정하는 진입점은 2곳뿐: 목록 행 클릭(`symbol-list.tsx:15·24`, 시장이 null 이면 disabled + 호출 막음으로 이중 방어)과 포지션 «주문» 의 라우터 상태(`preselected-symbol.ts:11-16`, 시장은 MARKET_TYPES 열거만, 값은 서버 포지션). 종목 쪽 입력은 검색칸(`symbol-picker.tsx:58`)뿐이고 이 칸은 대상을 정하지 않음. 국내는 KOSPI·KOSDAQ 만 1:1(`symbols.ts:21-22`), 해외 카탈로그는 빈 표라 전부 «선택 불가»(:25-27) — FLAG-23 결정·v3 §6 0행과 맞음. 주문 본문은 선택 값 그대로(`order-draft.ts:85-86`). 시험 고정: `symbol-picker.test.tsx:50`(코드 칸·시장 선택·«종목 조회» 없음) · `:59`(검색은 대상을 정하지 않음) · `:87`(KOSDAQ 행 → POST ticker·marketType 그대로) · `:103`(목록 밖 종목은 고를 수 없음) · `:114`(KONEX 행 disabled) · `:142`(해외 행 disabled + 이유), `preselected-symbol.test.ts`(모양이 틀리면 null). |

## 고침이 만든 문제

| ID | file:line | 근거 조항 | 무엇이 틀렸나 | 등급 | 출처 | 회귀 |
|---|---|---|---|---|---|---|
| R2-01 | frontend/trading-web/src/features/order-form/order-attempt-store.ts:105 | FH2 | «접수 확인 중» 에서 재전송이 4xx 를 받으면 바로 rejected 가 됨(«실패» + 입력 풀림 + 내용을 바꾸면 새 키, :60-61). 그 4xx 는 재전송만 거절한 것이고 앞 전송은 접수됐을 수 있음. 백엔드는 키 조회(OrderCommandService.kt:51)를 계좌 잠금(:55)보다 먼저 함. 앞 전송이 아직 처리 중이면 재전송은 잠금을 기다린 뒤 매도 수량 `check`(:89, 앞 전송이 :92 로 이미 잠금)에서 IllegalStateException → 400(GlobalExceptionHandler.kt:31-33). 조건: 연결이 끊긴 뒤 3초, 또는 시간 초과 10초 + 3초 안에 서버가 앞 전송을 못 끝냄 + 매도 전량(매수는 예수금이 빠듯할 때 같은 꼴 가능성, 확인 안 함). 결과: 접수된 주문이 «요청 값을 확인해 주세요» 로 보이고, 수량을 고쳐 내면 새 키로 두 번째 주문. 시험 없음(`order-attempt-store.test.ts:198-229` 는 첫 전송의 4xx 만 봄). 고칠 방향: 한 번이라도 모름이 된 키라면 뒤에 받은 4xx 를 거절로 확정하지 않고 같은 키를 유지. 시험 «모름 → 재전송 400 → 내용을 바꿔도 새 키 0» 추가. 사람 결정 근거: step-4.md §8 «리뷰 패널 1회차»(명확한 거절만 «실패», «실패로 보였는데 실제로는 접수» 금지) | blocker | 이번 수정 | 아니오 |
| R2-02 | docs/features/running/trading-web-shadcn-rebuild/feature-spec.md:142 | label:doc-claim-contradicts-code | EDGE-01 은 «키는 폼 초기화 때만 새로» 라고 적혀 있음. 이번 회차 사람 결정(step-4 §8 «명확한 거절만 수정 허용», FLAG-25 «내용이 바뀌면 새 키로 막음»)과 구현(order-attempt-store.ts:60-61)은 거절 뒤 내용을 바꾸면 초기화 없이 새 키를 씀. v3 §6 8행은 고쳤으나 feature-spec 은 고치지 않아 기준 문서 둘이 어긋남 | nit | 이번 수정 | 아니오 |

## 부작용, 버그·장애 위험

1. 2xx 해독이 계속 실패하면(백엔드가 decodeOrder 열거에 없는 값을 줄 때 등) 주문은 접수됐는데 «접수 확인 중» 이 끝나지 않음. 그 계좌의 입력이 새로고침 때까지 잠기고 3초마다 재전송이 계속됨. 사람 결정(2xx 해독 실패 = 접수 확인 중)과는 맞지만 이 상태를 끝내는 길이 없음. FLAG-22 에 «해독 실패가 반복될 때 끝내는 법» 을 사람 질문으로 추가하길 권함(maker 도 «남음» 으로 보고).
2. 재전송은 앱이 떠 있는 동안 주문 화면 밖에서도 상한 없이 3초마다 계속됨(FLAG-22 가정). 서버 장애 중에는 열린 탭 수만큼 POST 가 쌓임.
3. 같은 꼴이 이미 있는 행: 취소 DELETE(`use-cancel-order.ts`)는 연결 실패·5xx·시간 초과를 «실패 + 다시 시도» 로 보임. 앞 회차 L7 이고 이번 판정 행 밖.
4. «접수 확인 중» 동안 새로고침하면 메모리의 키가 사라져 같은 내용을 새 키로 낼 수 있음. 앞 회차 L6(should-fix)에서 남은 부분.
5. 포지션 «주문» 이동은 서버 포지션의 시장(NASDAQ 등)을 그대로 써서, 해외 보유 종목은 이번 커밋에서도 주문할 수 있음. 추측이 아니라 서버 사실이라 FLAG-23 결정(카탈로그 행 «선택 불가»)과 어긋나지는 않음. 다만 사람이 «해외는 이번엔 막힘» 으로 알고 있다면 알려야 함(maker 가정 5).
6. 종목 선택 상태가 계좌 게이트 밖(`order-page.tsx:18`)에 있어 계좌를 바꿔도 남음. 주식 계좌에서 고른 KOSPI 종목이 암호화폐 계좌 폼에 그대로 남는데, 이 조합을 백엔드가 막는지는 확인 안 함.

## 병합 판정

병합 불가 — 막음 1건(R2-01: «접수 확인 중» 뒤 재전송이 받은 4xx 를 거절로 확정해, 접수된 주문을 «실패» 로 보이고 새 키를 허용). L2 는 고침, L1 은 적힌 경로는 고쳤으나 R2-01 이 남음. 다음 재리뷰는 `order-attempt-store.ts` 와 그 시험만 보면 됨.
