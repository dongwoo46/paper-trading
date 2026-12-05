# Step 7 — 밀도·spacing·radius·surface 계약

> **구현 단계 하나.** state.md의 한 step에 대응한다. 실제 파일은 `steps/step-1.md`, `steps/step-2.md` … 로 복사해 쓴다.
> 작업 중 문제를 만나면 8번에 적고, 새 step·변경이 필요하면 state.md 변경 이력으로 올린다.
>
> **기능 하나를 보통 5~7개 phase(step)로 쪼갠다**(규모 따라 가감). step은 무에서 상상하지 않고 **planner·development-plan §5 설계에서 도출**한다. → 착수 시 [`step-scaffold`](../../../../../tools/step-scaffold.js)로 **state.md §2에 5~7 phase 로드맵을 적고 step-1.md만 생성**, 이후 **step-1 끝나면 step-2.md 생성**…식으로 *순차로* 만든다(로드맵은 미리 / 파일은 하나씩).
> **두 블록으로 나눠 채운다:**
> - **① 계획 = 착수 전 필수:** `0근거 · 1목표·범위 · 2접근(어떻게·순서) · 3의존 · 4완료기준`. planner·development-plan 설계에서 도출(상상 아님). **텅 비우지 않는다 — step은 "무엇을·어디까지·어떻게"의 기초 기반.**
> - **② 기록 = 개발하면서 (순차):** `5작업기록 · 6검증 · 7결과 · 8발견한문제`는 비워두고 step-1→step-2 순차로 채운다. 미리 쓰면 drift. **문제·변경이 생기면 이 step.md를 직접 수정**(사유는 state.md §3 변경이력).
>
> state와 관계 = **인덱스(state, 얇음) vs 상세(step, 두꺼움).** 안 겹친다.

---

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| step | 7 |
| 제목 | 밀도·spacing·radius·surface 계약 |
| 기능 | trading-web-visual-redesign |
| 근거 | development-plan.md §2·§5·§6 |
| 상태 | 할일 / 진행중 / 완료 / 막힘 |
| 담당 |  |

---

**━━ ① 계획 (착수 전 필수 · planner·development-plan 설계 기반) ━━**

## 1. 목표 · 범위  ① 골조

> 이 step(phase)이 **만드는 기능(무엇을)** + **어디까지(이 step 경계 — 다음 step으로 넘기는 건 명시)**.

- 만드는 기능: Browser 시각 루프를 연결하고 데이터 밀도형 spacing·radius·surface 토큰과 공용 workspace 골격을 테스트 우선으로 구현한다.
- 이 step 범위(어디까지): frontend/trading-web의 index.css, UI_GUIDE, shadcn Card/Button/Table, PageHeader, 신규 WorkspacePage·WorkspaceSection·WorkspaceToolbar 및 관련 계약 테스트

---

## 2. 접근 (어떻게 · 순서)  ① 골조

> 이 step(=phase)을 **어떤 방법으로, 어떤 순서로** 풀지 — 간략하게(한두 줄~몇 줄). feature-spec/development-plan 설계 기반.
> 거친 수준이면 된다(상세 작업 기록은 §5). **비워두지 않는다 — step의 기초 기반이 여기다.**

- Browser 실행면을 먼저 확인해 1440px·390px 증분 캡처 경로를 확보한다.
- 실패하는 정적·컴포넌트 테스트로 의미 토큰과 공용 workspace 사용 계약을 고정한다.
- 기존 shadcn 프리미티브를 토큰 소비 구조로 조정하고 대표 shell fixture를 캡처해 방향을 확인한다.

---

## 3. 의존  ① 골조

- 앞 step: Step 6 완료
- 선행 조건: confirmed feature-spec, in-review development-plan, planning approval, Browser surface

---

## 4. 완료 기준  ① 골조

- [ ] Browser에서 desktop/mobile 대표 shell 캡처가 가능하다.
- [ ] spacing·radius·surface 의미 토큰과 UI_GUIDE 계약이 일치한다.
- [ ] WorkspacePage·WorkspaceSection·WorkspaceToolbar·PageHeader 테스트가 통과한다.
- [ ] 기존 route·API·금융 계산 diff가 없다.

---

**━━ ② 기록 (개발하면서 순차로 채움 · 미리 X) ━━**

## 5. 작업 기록  ② 하면서

> §2 접근을 실제 작업으로 풀어쓰며 채운다(구체적으로 무엇을 했나).

-

---

## 6. 검증  ② 하면서

| 무엇 | 어떻게 확인 | 결과 |
|---|---|---|
|  | 테스트 / 스크린샷 / API 계약 / 수동 |  |

---

## 7. 결과  ② 하면서

- 한 일:
- 변경 파일 / PR:

---

## 8. 발견한 문제  ② 하면서

> 작업 중 발견 — 새 step·기존 변경·flag를 유발할 수 있다. 그때 이 step.md를 직접 수정(사유는 state.md §3).

| 문제 | 어떻게 처리 |
|---|---|
|  | 새 step 신설 / 기존 step 변경 / open-questions flag / 무시 |
