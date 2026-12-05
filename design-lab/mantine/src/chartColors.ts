// lightweight-charts 는 캔버스라 CSS 변수를 못 읽음 — Mantine 기본 테마 변수를 런타임에 해석
export function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mantine-color-${name}`).trim()
}
