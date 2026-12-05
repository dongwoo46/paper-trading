@../../CLAUDE.md
@AGENTS.md

# trading-web — 에이전트 지침

> 이 앱은 2026-11-15 shadcn/ui Base Nova 로 처음부터 다시 만들었습니다. 기준 문서는 `docs/features/running/trading-web-shadcn-rebuild/`(feature-spec · screen-spec-v3 · development-plan)입니다. 이 파일은 요약이고, 어긋나면 그 문서가 이깁니다.

## 스택·명령

- React 19 · TypeScript · Vite · Tailwind 4 · shadcn/ui(`base-nova`, base `base`) · 서버 상태는 TanStack Query(step 2 이후 도입)
- 명령(모두 `frontend/trading-web` 에서): `npm run build` · `npm run lint` · `npm test -- --run`
- Node 는 26 입니다(`.nvmrc` 한 곳, CI 가 그 파일을 읽음 — 사용자 결정 2026-11-15). 시험 도구는 Node 20 시절 고정값 vitest 4.1.x · jsdom 28.1.x · react-router 7 그대로이며(D12), 올리려면 사람 결정이 필요합니다.
- 개발 서버 프록시 표는 `proxy.config.ts` 한 곳입니다(D10). 대상 주소는 `VITE_TRADING_API_TARGET`·`VITE_COLLECTOR_API_TARGET`·`VITE_QUANT_API_TARGET` 로 바꿉니다.
- 폴더는 `src/app` → `src/pages` → `src/features` → `src/shared`(api·lib·ui) 이고, shadcn 컴포넌트 위치는 `src/shared/ui` 입니다(`components.json` 의 별칭이 가리킵니다).
