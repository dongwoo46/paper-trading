import { useId } from "react"

import { useTheme } from "@/app/providers/theme-provider"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

const THEME_OPTIONS = [
  { value: "system", label: "시스템" },
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
] as const

type ThemeValue = (typeof THEME_OPTIONS)[number]["value"]

const isThemeValue = (value: string): value is ThemeValue =>
  THEME_OPTIONS.some((option) => option.value === value)

/** v2 §1-12 테마 선택, 저장은 ThemeProvider 가 함 */
export function ThemeSelect() {
  const selectId = useId()
  const { theme, setTheme } = useTheme()

  return (
    <div>
      <label htmlFor={selectId} className="sr-only">
        테마
      </label>
      <NativeSelect
        id={selectId}
        size="sm"
        value={theme}
        onChange={(event) => {
          if (isThemeValue(event.target.value)) setTheme(event.target.value)
        }}
      >
        {THEME_OPTIONS.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}
