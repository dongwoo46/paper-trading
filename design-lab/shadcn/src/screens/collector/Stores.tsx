import { TriangleAlert } from 'lucide-react'
import { COLLECTOR_STATUS, type PostgresTable, type RedisPriceRow } from '@/shared/data'
import { formatCount, formatKRW, formatMs, formatPercent, formatTime } from '@/shared/format'
import { ConnBadge, DataTable, KpiCard, MiniBar, Region, type Column } from '@/components/kit'

const redisColumns: Column<RedisPriceRow>[] = [
  { key: 'key', header: '키', cell: (r) => <code className="text-[11px]">{r.key}</code> },
  { key: 'name', header: '종목', cell: (r) => r.name },
  { key: 'price', header: '가격', align: 'right', cell: (r) => formatKRW(r.price) },
  { key: 'at', header: '갱신 시각', cell: (r) => formatTime(r.updatedAt) },
  { key: 'age', header: '경과', align: 'right', cell: (r) => formatMs(r.ageMs), sort: (a, b) => a.ageMs - b.ageMs },
]
const tableColumns: Column<PostgresTable>[] = [
  { key: 'name', header: '테이블', cell: (t) => <code className="text-[11px]">{t.name}</code> },
  { key: 'rows', header: '행 수', align: 'right', cell: (t) => formatCount(t.rows, '') },
  { key: 'last', header: '마지막 batch 시각', cell: (t) => formatTime(t.lastBatchAt) },
]

export function RedisPanel() {
  const r = COLLECTOR_STATUS.redis
  return (
    <Region title="Redis 최신가" emptyText="최신가 데이터가 없습니다" loadingKind="rows">
      <div className="grid gap-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs md:grid-cols-5">
          <div>
            <dt className="text-muted-foreground">상태</dt>
            <dd>
              <ConnBadge status={r.status} />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">마지막 갱신</dt>
            <dd className="tabular-nums">{formatTime(r.lastUpdateAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">키 수</dt>
            <dd className="tabular-nums">{formatCount(r.keys, '개')}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">메모리</dt>
            <dd className="tabular-nums">{r.memoryMb} MB</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">적중률</dt>
            <dd className="tabular-nums">{formatPercent(r.hitRate)}</dd>
          </div>
        </dl>
        <DataTable columns={redisColumns} rows={r.latest} rowKey={(x) => x.key} />
      </div>
    </Region>
  )
}

export function PostgresPanel() {
  const p = COLLECTOR_STATUS.postgres
  return (
    <Region title="PostgreSQL 히스토리 적재" emptyText="적재 데이터가 없습니다" loadingKind="rows">
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <KpiCard label="적재 총 행 수" value={formatCount(p.totalRows, '')} />
          <KpiCard label="오늘 적재 행 수" value={formatCount(p.todayRows, '')} />
          <KpiCard label="24시간 batch" value={formatCount(p.batches24h)} />
          <KpiCard label="평균 batch 크기" value={formatCount(p.avgBatchSize, '')} />
          <KpiCard label="평균 batch 소요" value={formatMs(p.avgBatchMs)} />
          <KpiCard label="실패 batch" value={formatCount(p.failedBatches24h)} valueTone={-p.failedBatches24h} />
          <KpiCard label="마지막 batch" value={formatTime(p.lastBatchAt)} />
        </div>
        <DataTable columns={tableColumns} rows={p.tables} rowKey={(t) => t.name} />
      </div>
    </Region>
  )
}

export function BufferPanel() {
  const b = COLLECTOR_STATUS.buffer
  return (
    <Region title="이벤트 버퍼" emptyText="버퍼 정보가 없습니다" loadingKind="rows">
      <div className="grid gap-3">
        <div className="grid gap-1">
          <div className="flex justify-between text-xs tabular-nums">
            <span>
              대기 {formatCount(b.pending, '')} / 용량 {formatCount(b.capacity, '')}
            </span>
            <span>사용률 {formatPercent(b.usagePct, 1)}</span>
          </div>
          <MiniBar percent={b.usagePct} barClass={b.usagePct >= 80 ? 'bg-warn' : 'bg-primary'} />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs md:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">flush 정책</dt>
            <dd>{b.flushPolicy}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">마지막 flush</dt>
            <dd className="tabular-nums">{formatTime(b.lastFlushAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">24시간 폐기</dt>
            <dd className="tabular-nums">{formatCount(b.dropped24h)}</dd>
          </div>
        </dl>
        {b.dropped24h > 0 && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-warn">
            <TriangleAlert className="size-3.5" />
            24시간 동안 {formatCount(b.dropped24h)}이 폐기되었습니다
          </p>
        )}
      </div>
    </Region>
  )
}
