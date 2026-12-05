# UI Common — trading-web 금융 값·주문·비밀값 (paper-trading)
<!-- devkit:pointer
path: ^frontend/trading-web/src/.+\.(ts|tsx)$
signal: parseFloat|parseInt|Number\(|Math\.|idempotency|Idempotency|멱등|appKey|apiKey|accessToken|accountNo|취소|해지|재계산
why: trading-web 에서 금액·수량 처리, 주문 제출·취소, 브로커 비밀값·계좌번호 표시, 원장 대사를 다루는 TypeScript 코드
-->
<!-- devkit:form v2 -->
<!-- devkit:scope repo-only -->

> 이 레포 전용 규칙. 번호 `RULE-NN` 은 `docs/features/running/trading-web-shadcn-rebuild/feature-spec.md` 의 규칙 표 번호이고, 어긋나면 그 문서가 이긴다.

## 금융 값

<!-- gt:PTW3 -->
- 금액·수량·가격·수수료는 문자열로 다룬다. `parseFloat`·`parseInt`·`Number(`·`Math.` 를 쓰지 않고, 금액 계산은 서버 값만 쓴다. (RULE-03)
  Why: 스펙이 모든 금융 값에 부동소수점을 금지하고, 루트 CLAUDE.md «Financial Safety» 가 금액에 부동소수점 사용을 막는다(feature-spec RULE-03, FLAG-04·17 확정). — enforce: test:frontend/trading-web/src/test/guards/source-guards.test.ts
  Exception: 자산 추이 차트의 좌표 계산 함수 한 곳에서만 숫자 변환을 허용한다. 허용 목록은 사람이 확인한 뒤에만 채운다(DEC-03).

## 주문

<!-- gt:PTW4 -->
- 주문은 폼마다 새 멱등키를 쓰고, 제출 중에는 중복 제출을 막는다. (RULE-04)
  Why: 루트 CLAUDE.md 가 모든 주문 실행 흐름을 멱등하게 요구한다(feature-spec RULE-04 근거). — enforce: review

<!-- gt:PTW5 -->
- 주문 취소·구독 해지·세금 재계산은 확인 단계를 거친다. (RULE-07)
  Why: 되돌리기 어려운 동작이라 스펙이 확인 단계를 요구한다(feature-spec RULE-07, 주문 취소는 v2 규칙, 해지·재계산 확인은 보강). — enforce: review

## 비밀값·원장

<!-- gt:PTW6 -->
- 브로커 앱키·토큰 같은 비밀값은 화면에 입력·표시하지 않는다. 계좌번호는 가운데 자리를 가린다. (RULE-11)
  Why: 루트 CLAUDE.md 보안 규칙(비밀값 평문 저장·로깅 금지)과 FLAG-11 확정에서 온 규칙이다(feature-spec RULE-11). — enforce: review

<!-- gt:PTW7 -->
- 원장 대사 불일치를 화면에서 자동으로 고치지 않는다. (RULE-12)
  Why: 루트 CLAUDE.md 가 금융 상태를 암묵적으로 바꾸지 않고 감사 가능하게 둘 것을 요구한다(feature-spec RULE-12, FLAG-15·18). — enforce: review

## 데이터 출처

<!-- gt:PTW8 -->
- API 가 없는 영역은 가짜·예시 데이터로 채우지 않고 화면에서 뺀다. (RULE-13)
  Why: 스펙 v3 원칙 6 에서 온 규칙이다(feature-spec RULE-13). — enforce: review

<!-- gt:PTW9 -->
- 옛 `frontend/trading-web` 의 토큰·스타일·컴포넌트를 참고하거나 가져오지 않고, 옛 파일·git 이력을 열어 디자인을 옮기지 않는다. (RULE-10)
  Why: 사람의 절대 지시이고, import 검사는 옛 폴더 삭제 뒤 검사력이 0 이라 파일 blob 해시와 옛 CSS 변수 이름 일치를 시험으로 잡는다(feature-spec RULE-10, development-plan TWSR-D15). — enforce: test:frontend/trading-web/src/test/guards/source-guards.test.ts

## 작업 방식

<!-- gt:PTW10 -->
- 금융·상태 변경 로직은 시험을 먼저 쓴다(Red → Green). 시험이 실패하면 고칠 것은 코드다.
  Why: 루트 CLAUDE.md 개발 절차가 비즈니스 로직 변경에 TDD 를 요구한다. — enforce: review

<!-- gt:PTW11 -->
- 서버 응답 모양이 development-plan §4-1 과 다르면 멈추고 묻는다. 이 기능에서는 백엔드와 루트 `CLAUDE.md` 를 고치지 않는다.
  Why: 계획 §4-1(FLAG-08 대조 결과)과 실제 응답이 다르면 멈추고 확인하도록 계획이 정했다(development-plan 312행). — enforce: review
