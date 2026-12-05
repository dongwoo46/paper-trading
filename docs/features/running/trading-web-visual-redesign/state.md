# 실행 상태 — trading-web visual redesign

> `development-plan.md`를 기준으로 실제 구현·검증 상태를 추적한다. 단계 점유와 체크리스트는 `progress.md`에 둔다.

## 0. 메타데이터

| 항목 | 값 |
|---|---|
| 기능 | `trading-web-visual-redesign` |
| 기반 | `development-plan.md` |
| 브랜치 | `feature/trading-web-visual-redesign` |
| 갱신일 | 2026-08-17 |
| 전체 상태 | 진행중 |

## 1. 현재 위치

Step 7 착수 준비 중. 전면 리디자인 development-plan과 7개 추가 phase를 확정하고, 첫 구현 전에 Browser 시각 검증 실행면을 연결한다.

## 2. Step 목록

| step | 제목 | 상태 | 파일 | 비고 |
|---|---|---|---|---|
| 1 | 공용 정보 구조와 테스트 골조 | 완료 | `steps/step-1.md` | navigation·PageHeader·route error 골조 |
| 2 | 앱 셸·그룹 사이드바·유틸리티 TopBar | 완료 | `steps/step-2.md` | 4개 그룹·11개 destination |
| 3 | 작업 중심 홈 | 완료 | `steps/step-3.md` | 실제 기능 진입점·가짜 KPI 제거 |
| 4 | 10개 하위 화면 PageHeader 통합 | 완료 | `steps/step-4.md` | 총 11개 화면 단일 h1 |
| 5 | 반응형·접근성·motion 정리 | 완료 | `steps/step-5.md` | focus, inert, reduced motion, 1024px 경계 |
| 6 | 기존 범위 검증·리뷰·PR 마감 | 완료 | `steps/step-6.md` | PR #41 머지; 누락된 visual은 새 범위 Step 13으로 이관 |
| 7 | 밀도·spacing·radius·surface 계약 | 할일 | `steps/step-7.md` | Browser preflight + 공용 workspace 골격 |
| 8 | 앱 셸·내비게이션·홈 전면 재구성 | 할일 | `steps/step-8.md` | 56px TopBar·248px Sidebar·핵심 작업 홈 |
| 9 | 계좌·주문·포트폴리오 UX 재구성 | 할일 | `steps/step-9.md` | 대표 행동과 결과 우선 |
| 10 | 실시간·히스토리·매크로 UX 재구성 | 할일 | `steps/step-10.md` | 데이터 운영 흐름 통일 |
| 11 | 통합 차트·차트 분석 UX 재구성 | 할일 | `steps/step-11.md` | 심볼 선택→핵심 결과→상세 |
| 12 | 세금·거래 일지·상태 카피·모바일 정리 | 할일 | `steps/step-12.md` | 쉬운 한글·단계적 노출 |
| 13 | 전체 QA·시각 검증·독립 리뷰 | 할일 | `steps/step-13.md` | 1440px·390px 캡처와 전 회귀 |

## 3. 변경 이력

| 날짜 | 변경 | 이유 |
|---|---|---|
| 2026-08-16 | route 오류 설계 변경 | 선언형 `<Routes>`에는 `errorElement`가 적용되지 않아 React 오류 경계로 교정 |
| 2026-08-16 | 1024px 반응형 경계 단일화 | App·Sidebar JS와 Tailwind `lg`의 경계 drift 및 desktop inert/focus 회귀 해소 |
| 2026-08-16 | 최종 deterministic QA 확정 | 34 files/152 tests, lint, build, route/API diff 모두 통과 |
| 2026-08-17 | 전면 리디자인으로 범위 변경 | 패딩·마진·radius·화면 구조까지 재설계하고 UX를 쉽고 간단하게 만들라는 사용자 요구 반영 |

## 4. 막힘·이슈

| 이슈 | 영향 step | 필요한 후속 |
|---|---|---|
| 현재 세션에 browser surface 없음 | Step 7 착수·Step 13 visual gate | 첫 구현 전 Browser 연결, 이후 desktop/mobile 증분 캡처 |
