# Architecture — trading-web 폴더 계층 (paper-trading)
<!-- devkit:pointer
path: ^frontend/trading-web/src/.+\.(ts|tsx)$
signal: src/shared/api|src/test|src/app|src/pages|src/features|fetch\(
why: trading-web 화면·도메인·공용 코드의 폴더 계층과 API 호출 경계를 다루는 TypeScript 코드
-->
<!-- devkit:form v2 -->
<!-- devkit:scope repo-only -->

> 이 레포 전용 규칙. 기준 문서는 `docs/features/running/trading-web-shadcn-rebuild/development-plan.md` 의 D7·D11(여기서는 TWSR-D7·TWSR-D11 로 적는다. TWSR = trading-web-shadcn-rebuild)이고, 어긋나면 그 문서가 이긴다.

## 계층

<!-- gt:PTW1 -->
- `frontend/trading-web/src` 는 `app`(셸·providers·라우터·전역 스타일) → `pages`(화면) → `features`(도메인 조합) → `shared`(api·lib·ui) 순으로만 의존한다. 아래 층이 위 층을 import 하지 않고, API 호출은 `src/shared/api` 한 곳으로만 한다.
  Why: 호출 경계가 한 곳이어야 TWSR-D4 의 무손실 JSON 디코더를 우회하는 호출을 시험으로 막을 수 있고(development-plan TWSR-D7), 이 계층은 옛 앱의 아키텍처 결정(ADR-001 FSD)을 이어받은 것이다. — enforce: review
  Exception: shadcn 컴포넌트는 `npx shadcn@4.23.0 add <이름>` 으로 `src/shared/ui` 에 추가한다(`components.json` 의 별칭이 그 위치를 가리킨다).

<!-- gt:PTW2 -->
- 시험 전용 자료는 `src/test/` 에만 두고, 시험 파일 밖에서는 `src/test` 를 import 하지 않는다.
  Why: 시험용 자료가 앱 번들에 섞이지 않게 소스 검사 시험이 막는다(development-plan TWSR-D11 (c)). — enforce: test:frontend/trading-web/src/test/guards/source-guards.test.ts
