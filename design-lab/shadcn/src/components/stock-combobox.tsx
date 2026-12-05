import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STOCKS } from '@/shared/data'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface Props {
  value: string
  onChange: (code: string) => void
  /** 값이 비어 있을 수 있는 필터용(전체 항목 노출) */
  allLabel?: string
  className?: string
}

/** 종목명·코드 검색 가능한 선택 입력 (shadcn combobox 패턴) */
export function StockCombobox({ value, onChange, allLabel, className }: Props) {
  const [open, setOpen] = useState(false)
  const current = STOCKS.find((s) => s.code === value)
  const pick = (code: string) => {
    onChange(code)
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" className={cn('justify-between font-normal', className)} />}>
        <span className="truncate">{current ? `${current.name} (${current.code})` : (allLabel ?? '종목 선택')}</span>
        <ChevronsUpDown className="opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="종목명 또는 코드 검색" />
          <CommandList>
            <CommandEmpty>검색 결과가 없습니다</CommandEmpty>
            <CommandGroup>
              {allLabel && (
                <CommandItem value="전체" onSelect={() => pick('')}>
                  {allLabel}
                  {value === '' && <Check className="ml-auto" />}
                </CommandItem>
              )}
              {STOCKS.map((s) => (
                <CommandItem key={s.code} value={`${s.name} ${s.code}`} onSelect={() => pick(s.code)}>
                  {s.name}
                  <span className="text-muted-foreground">{s.code}</span>
                  {value === s.code && <Check className="ml-auto" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
