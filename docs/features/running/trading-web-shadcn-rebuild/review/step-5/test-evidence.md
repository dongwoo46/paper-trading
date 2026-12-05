# step-5 작성자 시험 증거 (메인 세션 직접 실행, 2026-11-15)

기준: HEAD `ac212c8` + 미커밋 step-5 변경분, 경로 `frontend/trading-web`.

| 명령 | 결과 |
|---|---|
| `npm run build` | 0 종료 (recharts 로 청크 883kB 경고만) |
| `npm run lint` | 0 종료 |
| `npm test -- --run` (Node 26) | 0 종료 · Test Files 66 passed · Tests 938 passed · 오류 줄 없음 |
| `npx -y node@20.19.0 node_modules/vitest/vitest.mjs --run` | 0 종료 · 66 files · 938 passed · «Errors» 0건 |

리뷰어는 전체 시험을 다시 돌리지 않는다(필요하면 단일 파일만).
