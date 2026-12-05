import { useMemo, useState } from 'react'
import { useTableSortable, type TablePlugin } from '@astryxdesign/core/Table'

export type Row<T> = T & Record<string, unknown>
export const asRows = <T,>(a: T[]) => a as Row<T>[]

export type Dir = 'ascending' | 'descending'

/** 제어형 정렬 상태 + 정렬 플러그인(Astryx useTableSortable). 실제 정렬은 apply()로 데이터에 적용한다. */
export function useSort<T>(initialKey: string, initialDir: Dir, getters: Record<string, (r: T) => number | string>) {
  const [sort, setSort] = useState<{ sortKey: string; direction: Dir }[]>([{ sortKey: initialKey, direction: initialDir }])
  const plugin = useTableSortable({ sort, onSortChange: (s) => setSort(s.length ? s : sort) }) as TablePlugin<any>
  const apply = useMemo(
    () => (data: T[]) => {
      const { sortKey, direction } = sort[0]
      const g = getters[sortKey]
      if (!g) return data
      const m = direction === 'ascending' ? 1 : -1
      return [...data].sort((a, b) => {
        const x = g(a)
        const y = g(b)
        return (x < y ? -1 : x > y ? 1 : 0) * m
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sort],
  )
  return { plugin, apply, sort }
}

/** 행 클릭 선택(단일). Astryx TablePlugin 확장점(transformBodyRow)으로 구현한다. */
export function rowSelectPlugin<T extends Record<string, unknown>>(
  selectedKey: string | null,
  getKey: (r: T) => string,
  onSelect: (r: T) => void,
): TablePlugin<T> {
  return {
    transformBodyRow: (props, item) => {
      const key = getKey(item)
      const sel = key === selectedKey
      return {
        ...props,
        htmlProps: {
          ...props.htmlProps,
          'aria-selected': sel,
          onClick: (e) => {
            props.htmlProps.onClick?.(e)
            if (!(e.target as HTMLElement).closest('button,a,input')) onSelect(item)
          },
          style: { ...props.htmlProps.style, cursor: 'pointer', background: sel ? 'var(--color-accent-muted)' : undefined },
        },
      }
    },
  }
}

/** 합계 행 등 굵게 보이는 행에 쓰는 표시 */
export const TOTAL = '__total'
