import { useMemo, useState } from 'react'
import { ArrowRight, Plus, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { ACCOUNTS, type ApprovalStatus, type Strategy } from '@/shared/data'
import { CREATOR_LABEL, ENGINE_LABEL, formatDateTime } from '@/shared/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AiNotice, ApprovalBadge, DataTable, EngineBadge, KpiCard, OrderableBadge, Region, type Column } from '@/components/kit'
import { SignalLogPanel } from './strategy/SignalLogPanel'
import { StrategyDetail } from './strategy/StrategyDetail'
import { applyOverrides, familySorted, KIND_LABEL, type StrategyOverride } from './strategy/model'

const all = (label: string, map: Record<string, string>) => [{ value: 'ALL', label }, ...Object.entries(map).map(([value, l]) => ({ value, label: l }))]
const APPROVAL_ITEMS = all('승인 상태: 전체', { CANDIDATE: '후보', VALIDATING: '검증중', PENDING_APPROVAL: '승인대기', OPERATING: '운영중', INACTIVE: '비활성' })
const ENGINE_ITEMS = all('엔진 상태: 전체', ENGINE_LABEL)
const CREATOR_ITEMS = all('생성 주체: 전체', CREATOR_LABEL)
const KIND_ITEMS = all('규칙 종류: 전체', KIND_LABEL)

function Filter({ items, value, onChange, width = 'w-40' }: { items: { value: string; label: string }[]; value: string; onChange: (v: string) => void; width?: string }) {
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

function Lineage({ list, selectedId, onSelect }: { list: Strategy[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const families = [...new Set(list.map((s) => s.family))]
  return (
    <div className="grid gap-4">
      {families.map((f) => {
        const versions = familySorted(list.filter((s) => s.family === f))
        return (
          <div key={f} className="grid gap-1.5">
            <span className="text-xs font-medium">{versions[0].familyName}</span>
            <div className="flex flex-wrap items-center gap-2">
              {versions.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2">
                  {i > 0 && <ArrowRight className="size-4 text-muted-foreground" />}
                  <button type="button" onClick={() => onSelect(s.id)} className={cn('grid gap-1 rounded-lg border p-2 text-left text-xs hover:bg-muted/50', s.id === selectedId && 'border-primary ring-1 ring-primary')}>
                    <span className="font-semibold">v{s.version}</span>
                    <ApprovalBadge status={s.approval} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function StrategyScreen() {
  const { params } = useApp()
  const [overrides, setOverrides] = useState<Record<string, StrategyOverride>>({})
  const [approval, setApproval] = useState('ALL')
  const [engine, setEngine] = useState(params.engine ?? 'ALL')
  const [creator, setCreator] = useState('ALL')
  const [kind, setKind] = useState('ALL')
  const [family, setFamily] = useState('ALL')
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'list' | 'lineage'>('list')
  const [selectedId, setSelectedId] = useState<string | null>(params.strategyId ?? null)

  const strategies = useMemo(() => applyOverrides(overrides), [overrides])
  const familyItems = useMemo(() => [{ value: 'ALL', label: 'family: 전체' }, ...[...new Map(strategies.map((s) => [s.family, s.familyName])).entries()].map(([value, label]) => ({ value, label }))], [strategies])
  const rows = useMemo(
    () =>
      familySorted(strategies).filter(
        (s) =>
          (approval === 'ALL' || s.approval === approval) &&
          (engine === 'ALL' || s.engine === engine) &&
          (creator === 'ALL' || s.creator === creator) &&
          (kind === 'ALL' || s.kind === kind) &&
          (family === 'ALL' || s.family === family) &&
          s.name.includes(query),
      ),
    [strategies, approval, engine, creator, kind, family, query],
  )
  const selected = strategies.find((s) => s.id === selectedId) ?? null
  const signals24h = strategies.reduce((a, s) => a + s.signals24h, 0)
  const count = (a: ApprovalStatus) => strategies.filter((s) => s.approval === a).length
  const accountName = (id: string | null) => ACCOUNTS.find((a) => a.id === id)?.name ?? '-'

  const columns: Column<Strategy>[] = [
    {
      key: 'name',
      header: '전략명',
      cell: (s) => (
        <span className="grid leading-tight">
          <span className="font-medium">{s.name}</span>
          <span className="text-[11px] text-muted-foreground">{KIND_LABEL[s.kind]}</span>
        </span>
      ),
      sort: (a, b) => a.name.localeCompare(b.name),
    },
    { key: 'family', header: '전략 family', cell: (s) => s.familyName },
    { key: 'version', header: '버전', align: 'center', cell: (s) => `v${s.version}`, sort: (a, b) => a.version - b.version },
    { key: 'parent', header: '부모 버전', align: 'center', cell: (s) => (s.parentVersion === null ? '-' : `v${s.parentVersion} ← ${s.parentId}`) },
    { key: 'kind', header: '규칙 종류', align: 'center', cell: (s) => KIND_LABEL[s.kind] },
    { key: 'creator', header: '생성 주체', align: 'center', cell: (s) => CREATOR_LABEL[s.creator] },
    { key: 'approval', header: '승인 상태', align: 'center', cell: (s) => <ApprovalBadge status={s.approval} /> },
    { key: 'engine', header: '엔진 상태', align: 'center', cell: (s) => <EngineBadge state={s.engine} /> },
    { key: 'orderable', header: '주문 가능', align: 'center', cell: (s) => <OrderableBadge approval={s.approval} engine={s.engine} /> },
    { key: 'account', header: '대상 계좌', cell: (s) => accountName(s.accountId) },
    { key: 'last', header: '최근 signal', cell: (s) => (s.lastSignalAt ? formatDateTime(s.lastSignalAt) : '-'), sort: (a, b) => (a.lastSignalAt ?? '') .localeCompare(b.lastSignalAt ?? '') },
    { key: 's24', header: '24시간 signal', align: 'right', cell: (s) => s.signals24h, sort: (a, b) => a.signals24h - b.signals24h },
  ]

  return (
    <div className="grid gap-3">
      <AiNotice />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="전체 전략" value={`${strategies.length}개`} />
        <KpiCard label="운영중" value={`${count('OPERATING')}개`} />
        <KpiCard label="승인 대기" value={`${count('PENDING_APPROVAL')}건`} />
        <KpiCard label="엔진 실행 중" value={`${strategies.filter((s) => s.engine === 'RUNNING').length}개`} />
        <KpiCard label="최근 24시간 signal" value={`${signals24h}건`} />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Region
          title="전략 목록"
          hint={`${rows.length}개`}
          emptyText="등록된 전략이 없습니다"
          emptyAction={
            <Button size="sm">
              <Plus />
              전략 등록
            </Button>
          }
          loadingKind="rows"
          actions={
            <ToggleGroup variant="outline" size="sm" spacing={0} value={[view]} onValueChange={(v) => v.length && setView(v[0] as typeof view)}>
              <ToggleGroupItem value="list">목록</ToggleGroupItem>
              <ToggleGroupItem value="lineage">버전 계보</ToggleGroupItem>
            </ToggleGroup>
          }
        >
          <div className="mb-3 flex flex-wrap gap-2">
            <Filter items={APPROVAL_ITEMS} value={approval} onChange={setApproval} />
            <Filter items={ENGINE_ITEMS} value={engine} onChange={setEngine} />
            <Filter items={CREATOR_ITEMS} value={creator} onChange={setCreator} width="w-36" />
            <Filter items={KIND_ITEMS} value={kind} onChange={setKind} width="w-44" />
            <Filter items={familyItems} value={family} onChange={setFamily} width="w-44" />
            <div className="relative">
              <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="전략명 검색" className="h-7 w-40 pl-7 text-xs" />
            </div>
          </div>
          {view === 'list' ? (
            <DataTable columns={columns} rows={rows} rowKey={(s) => s.id} selectedKey={selectedId} onRowClick={(s) => setSelectedId(s.id)} />
          ) : (
            <Lineage list={rows} selectedId={selectedId} onSelect={setSelectedId} />
          )}
        </Region>
        <StrategyDetail strategy={selected} onChange={(id, o) => setOverrides((m) => ({ ...m, [id]: { ...m[id], ...o } }))} />
      </div>

      <SignalLogPanel strategyId={selectedId} />
    </div>
  )
}

