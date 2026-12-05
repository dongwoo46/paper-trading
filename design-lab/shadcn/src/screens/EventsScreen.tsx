import { useMemo, useState } from 'react'
import { LoaderCircle, Search, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { MARKET_EVENTS, type AffectedStock, type EventKind, type MarketEvent, type SimulationStatus } from '@/shared/data'
import { formatChangeRate, formatDateTime, SIM_STATUS_LABEL } from '@/shared/format'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AiNotice, DataTable, Region, ToneText, type Column } from '@/components/kit'

const KIND_LABEL: Record<EventKind, string> = { NEWS: '뉴스', DISCLOSURE: '공시', MACRO: '매크로' }
const DIRECTION_LABEL = { up: '상승', down: '하락', flat: '중립' }
const SCENARIOS = [
  { key: 'bull', label: '강세', bar: 'bg-up' },
  { key: 'neutral', label: '중립', bar: 'bg-muted-foreground' },
  { key: 'bear', label: '약세', bar: 'bg-down' },
] as const

const categories = [...new Set(MARKET_EVENTS.map((e) => e.category))]
const KIND_ITEMS = [{ value: 'ALL', label: '출처 종류: 전체' }, ...Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))]
const CATEGORY_ITEMS = [{ value: 'ALL', label: '사건 유형: 전체' }, ...categories.map((c) => ({ value: c, label: c }))]
const SIM_ITEMS = [{ value: 'ALL', label: '시뮬레이션: 전체' }, ...Object.entries(SIM_STATUS_LABEL).map(([value, label]) => ({ value, label }))]

const simStyle: Record<SimulationStatus, string> = {
  QUEUED: 'text-muted-foreground',
  RUNNING: 'border-warn/50 bg-warn/15',
  DONE: 'border-chart-4/50 bg-chart-4/15',
  FAILED: 'border-destructive/40 bg-destructive/10 text-destructive',
}
function SimBadge({ status }: { status: SimulationStatus }) {
  return (
    <Badge variant="outline" className={simStyle[status]}>
      {SIM_STATUS_LABEL[status]}
    </Badge>
  )
}

function Filter({ items, value, onChange, width }: { items: { value: string; label: string }[]; value: string; onChange: (v: string) => void; width: string }) {
  return (
    <Select items={items} value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger size="sm" className={width}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Results({ e, status, onSector }: { e: MarketEvent; status: SimulationStatus; onSector: (s: string) => void }) {
  const { nav } = useApp()
  if (status === 'QUEUED') return <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">시뮬레이션 대기 중 — 결과 없음</p>
  if (status === 'RUNNING') {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" />
        분석 중
      </div>
    )
  }
  const stockColumns: Column<AffectedStock>[] = [
    { key: 'name', header: '종목', cell: (s) => s.name },
    { key: 'dir', header: '방향', align: 'center', cell: (s) => <ToneText value={s.direction === 'up' ? 1 : s.direction === 'down' ? -1 : 0}>{DIRECTION_LABEL[s.direction]}</ToneText> },
    { key: 'impact', header: '예상 영향률', align: 'right', cell: (s) => <ToneText value={s.impactPct}>{formatChangeRate(s.impactPct)}</ToneText> },
  ]
  return (
    <div className="grid gap-3">
      <div className="grid gap-2">
        <div className="grid gap-2 md:grid-cols-3">
          {SCENARIOS.map((s) => {
            const sc = e.scenarios[s.key]
            return (
              <div key={s.key} title={sc.narrative} className="grid gap-1 rounded-lg border p-3 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">{s.label}</span>
                  <span className="tabular-nums">확률 {sc.probability}%</span>
                </div>
                <span>
                  예상 영향률 <ToneText value={sc.expectedImpactPct}>{formatChangeRate(sc.expectedImpactPct)}</ToneText>
                </span>
                <span className="text-muted-foreground">기간 {sc.horizon}</span>
                <p className="line-clamp-3 text-muted-foreground">{sc.narrative}</p>
              </div>
            )
          })}
        </div>
        <div className="flex h-2 overflow-hidden rounded-full">
          {SCENARIOS.map((s) => (
            <div key={s.key} className={s.bar} style={{ width: `${e.scenarios[s.key].probability}%` }} title={`${s.label} ${e.scenarios[s.key].probability}%`} />
          ))}
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="grid content-start gap-2">
          <span className="text-xs font-medium">영향 섹터</span>
          <div className="flex flex-wrap gap-1.5">
            {e.affectedSectors.map((s) => (
              <button key={s} type="button" onClick={() => onSector(s)}>
                <Badge variant="secondary">{s}</Badge>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <span className="text-xs font-medium">영향 종목</span>
          <DataTable columns={stockColumns} rows={e.affectedStocks} rowKey={(s) => s.code} onRowClick={(s) => nav('chart', { code: s.code })} />
        </div>
      </div>
    </div>
  )
}

export function EventsScreen() {
  const [kind, setKind] = useState('ALL')
  const [category, setCategory] = useState('ALL')
  const [sim, setSim] = useState('ALL')
  const [from, setFrom] = useState('2026-10-01')
  const [to, setTo] = useState('2026-11-13')
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [overrides, setOverrides] = useState<Record<string, SimulationStatus>>({})

  const statusOf = (e: MarketEvent): SimulationStatus => overrides[e.id] ?? e.simulation.status
  const list = useMemo(
    () =>
      MARKET_EVENTS.filter(
        (e) =>
          (kind === 'ALL' || e.kind === kind) &&
          (category === 'ALL' || e.category === category) &&
          (sim === 'ALL' || (overrides[e.id] ?? e.simulation.status) === sim) &&
          e.at.slice(0, 10) >= from &&
          e.at.slice(0, 10) <= to &&
          e.title.includes(query) &&
          (sector === null || e.affectedSectors.includes(sector)),
      ).sort((a, b) => (a.at < b.at ? 1 : -1)),
    [kind, category, sim, from, to, query, sector, overrides],
  )
  const selected = MARKET_EVENTS.find((e) => e.id === selectedId) ?? null
  const status = selected ? statusOf(selected) : null

  const run = (e: MarketEvent) => {
    setOverrides((m) => ({ ...m, [e.id]: 'RUNNING' }))
    window.setTimeout(() => {
      setOverrides((m) => ({ ...m, [e.id]: 'DONE' }))
      toast.success('시뮬레이션이 완료되었습니다', { description: e.title })
    }, 2500)
  }

  return (
    <div className="grid gap-3">
      <AiNotice text="뉴스·공시·매크로 사건을 분류하고 시나리오별 영향을 시뮬레이션합니다. 결과는 참고 정보이며 주문을 만들지 않습니다." />
      <AiNotice />
      <div className="grid gap-3 xl:grid-cols-[400px_minmax(0,1fr)]">
        <Region title="사건 목록" hint={`총 ${list.length}건`} emptyText="수집된 사건이 없습니다" loadingKind="rows" contentClassName="grid gap-2 p-2">
          <div className="flex flex-wrap gap-1.5">
            <Filter items={KIND_ITEMS} value={kind} onChange={setKind} width="w-36" />
            <Filter items={CATEGORY_ITEMS} value={category} onChange={setCategory} width="w-36" />
            <Filter items={SIM_ITEMS} value={sim} onChange={setSim} width="w-36" />
            <Input type="date" aria-label="시작일" className="h-7 w-32 text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label="종료일" className="h-7 w-32 text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
            <div className="relative">
              <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="제목 검색" className="h-7 w-32 pl-7 text-xs" />
            </div>
            {sector && (
              <Button size="xs" variant="secondary" onClick={() => setSector(null)}>
                섹터: {sector} <X />
              </Button>
            )}
          </div>
          <ul className="grid gap-2">
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setSelectedId(e.id)} className={cn('grid w-full gap-1.5 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50', e.id === selectedId && 'border-primary bg-muted/50 ring-1 ring-primary')}>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-muted-foreground tabular-nums">{formatDateTime(e.at)}</span>
                    <Badge variant="outline">{KIND_LABEL[e.kind]}</Badge>
                    <Badge variant="secondary">{e.category}</Badge>
                    <span className="ml-auto">
                      <SimBadge status={statusOf(e)} />
                    </span>
                  </div>
                  <span className="font-medium">{e.title}</span>
                  <span className="text-xs text-muted-foreground">{e.source}</span>
                </button>
              </li>
            ))}
          </ul>
        </Region>

        <div className="grid min-w-0 content-start gap-3">
          <Region title="사건 상세" hint={selected?.title} stateOverride="ready">
            {selected && status ? (
              <div className="grid gap-4">
                <div className="grid gap-1.5">
                  <h2 className="text-base font-semibold">{selected.title}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">{formatDateTime(selected.at)}</span>
                    <span>{selected.source}</span>
                    <Badge variant="secondary">{selected.category}</Badge>
                  </div>
                  <p className="leading-relaxed">{selected.summary}</p>
                </div>

                <section className="grid gap-2 rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">시뮬레이션 상태</span>
                    <Button size="xs" variant="outline" disabled={status === 'RUNNING'} onClick={() => run(selected)}>
                      {status === 'RUNNING' ? '진행 중...' : status === 'QUEUED' ? '시뮬레이션 실행' : '시뮬레이션 재실행'}
                    </Button>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs md:grid-cols-5">
                    <div>
                      <dt className="text-muted-foreground">상태</dt>
                      <dd>
                        <SimBadge status={status} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">엔진</dt>
                      <dd>{selected.simulation.engine}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">시작·종료</dt>
                      <dd className="tabular-nums">
                        {selected.simulation.startedAt ? formatDateTime(selected.simulation.startedAt) : '-'} ~ {selected.simulation.finishedAt ? formatDateTime(selected.simulation.finishedAt) : '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">시나리오 생성 수</dt>
                      <dd>{status === 'DONE' ? selected.simulation.scenarioCount : 0}개</dd>
                    </div>
                    <div className="grid gap-1">
                      <dt className="text-muted-foreground">진행률</dt>
                      <dd>
                        <Progress value={status === 'DONE' ? 100 : selected.simulation.progress} />
                      </dd>
                    </div>
                  </dl>
                  {status === 'FAILED' && (
                    <Alert variant="destructive">
                      <TriangleAlert />
                      <AlertDescription className="flex items-center justify-between gap-3">
                        시뮬레이션이 실패했습니다.
                        <Button size="xs" variant="outline" onClick={() => run(selected)}>
                          재실행
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )}
                </section>

                {status !== 'FAILED' && <Results e={selected} status={status} onSector={setSector} />}

                <section className="grid gap-1.5">
                  <span className="text-xs font-medium">근거 문서</span>
                  <ul className="grid divide-y rounded-lg border">
                    {selected.evidenceDocs.map((d) => (
                      <li key={d.title}>
                        <button type="button" onClick={() => toast.info('문서 상세는 비교용 구현에서 자리만 둡니다')} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted/50">
                          <span className="font-medium">{d.title}</span>
                          <span className="text-muted-foreground">
                            {d.source} · {d.date}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            ) : (
              <p className="py-10 text-center text-muted-foreground">왼쪽에서 사건을 선택하세요</p>
            )}
          </Region>
        </div>
      </div>
    </div>
  )
}
