import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = { viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function BellIcon(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M5 8a5 5 0 0 1 10 0c0 4 1.5 5 1.5 5h-13S5 12 5 8Z" />
      <path d="M8.5 16a1.6 1.6 0 0 0 3 0" />
    </svg>
  )
}
export function RefreshIcon(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M16 10a6 6 0 1 1-1.8-4.3" />
      <path d="M16 3.5V6h-2.5" />
    </svg>
  )
}
export function PlusIcon(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M10 4v12M4 10h12" />
    </svg>
  )
}
/** 라이브러리 내장 아이콘에 없는 항목: 첫 글자 아이콘 */
export const letterIcon = (ch: string) =>
  function LetterIcon(p: P) {
    return (
      <svg viewBox="0 0 20 20" {...p}>
        <text x="10" y="14.5" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">
          {ch}
        </text>
      </svg>
    )
  }
