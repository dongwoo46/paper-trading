# trading-web — 에이전트 지침

> 이 앱은 2026-11-15 shadcn/ui Base Nova 로 처음부터 다시 만들었습니다. 기준 문서는 `docs/features/running/trading-web-shadcn-rebuild/`(feature-spec · screen-spec-v3 · development-plan)입니다. 이 파일은 요약이고, 어긋나면 그 문서가 이깁니다.
> UI 작업은 `docs/UI_GUIDE.md` 를 먼저 적용합니다. 아래 «D», «RULE» 는 development-plan·feature-spec 의 번호입니다.

## 스택·명령

- React 19 · TypeScript · Vite · Tailwind 4 · shadcn/ui(`base-nova`, base `base`) · 서버 상태는 TanStack Query(step 2 이후 도입)
- 명령(모두 `frontend/trading-web` 에서): `npm run build` · `npm run lint` · `npm test -- --run`
- Node 는 26 입니다(`.nvmrc` 한 곳, CI 가 그 파일을 읽음 — 사용자 결정 2026-11-15). 시험 도구는 Node 20 시절 고정값 vitest 4.1.x · jsdom 28.1.x · react-router 7 그대로이며(D12), 올리려면 사람 결정이 필요합니다.
- 개발 서버 프록시 표는 `proxy.config.ts` 한 곳입니다(D10). 대상 주소는 `VITE_TRADING_API_TARGET`·`VITE_COLLECTOR_API_TARGET`·`VITE_QUANT_API_TARGET` 로 바꿉니다.

## 폴더 (D7)

`src/app` → `src/pages` → `src/features` → `src/shared`(api·lib·ui) 계층. shadcn 컴포넌트 위치는 `src/shared/ui` 이고 `components.json` 의 별칭이 가리킵니다.

## 규칙 색인

- 폴더 계층·API 호출 경계·시험 전용 자료: `rules/architecture.md`
- 금융 값 표기·주문 멱등성·확인 단계·비밀값 표시·원장 대사·데이터 출처·옛 디자인 자산·작업 방식(RULE-03·04·07·10·11·12·13): `rules/ui-common.md`
