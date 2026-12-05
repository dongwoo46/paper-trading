// devkit:test-exempt 셸 구성·자리 화면·shadcn 생성물은 짝 시험 대신 shell.test.tsx·App.test.tsx 통합 시험과 기능별 시험이 동작을 덮음(step-3 §6)
import { Route, Routes } from "react-router"

import { NotFoundPage } from "@/pages/not-found/not-found-page"

import { SCREENS } from "./screens"
import { AppShell } from "./shell/app-shell"

/** 화면 7개(v3 §1)가 공통 셸 안에 들어감, 그 밖의 경로는 안내 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        {SCREENS.map(({ path, Page }) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
