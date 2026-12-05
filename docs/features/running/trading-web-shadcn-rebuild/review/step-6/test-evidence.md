# step-6 작성자 시험 증거

- 기준: worktree `feature/trading-web-shadcn-rebuild`, HEAD `347043e` 위 미커밋 step-6 변경분.
- 실행자: 메인 세션 직접(2026-11-16), Node `v26.0.0`, `frontend/trading-web` 에서.

| 명령 | 결과 |
|---|---|
| `npm run build` | 0 종료(`✓ built in 304ms`, 번들 500kB 초과 경고만) |
| `npx eslint .` | 0 종료 |
| `npm test -- --run` | Test Files 76 passed (76), Tests 1130 passed (1130) |

- 착수 전 958 → 1130(시험 +172). 세부는 [steps/step-6.md](../../steps/step-6.md) §6.
