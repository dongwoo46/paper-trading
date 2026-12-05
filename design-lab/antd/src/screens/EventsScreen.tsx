import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, App as AntApp, Button, Card, Col, DatePicker, Descriptions, Empty, Input, Progress, Row, Select, Space, Table, Tag, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { MARKET_EVENTS, type AffectedStock, type EvidenceDoc, type EventKind, type MarketEvent, type Scenario, type SimulationStatus } from '../shared/data'
import { SIM_STATUS_LABEL, formatChangeRate, formatDateTime, formatPercent } from '../shared/format'
import { NoticeBar, Region, Tx } from '../ui/common'
import { useApp, useTones } from '../ui/ctx'

const KIND_LABEL: Record<EventKind, string> = { NEWS: '뉴스', DISCLOSURE: '공시', MACRO: '매크로' }
const KIND_COLOR: Record<EventKind, string> = { NEWS: 'blue', DISCLOSURE: 'purple', MACRO: 'orange' }
const SIM_COLOR: Record<SimulationStatus, string> = { QUEUED: 'default', RUNNING: 'processing', DONE: 'success', FAILED: 'error' }
const DIR = { up: ['상승', 'red'], down: ['하락', 'blue'], flat: ['중립', 'default'] } as const
type Sim = MarketEvent['simulation']

export default function EventsScreen() {
  const { nav } = useApp()
  const { message } = AntApp.useApp()
  const { color } = useTones()
  const [kind, setKind] = useState('ALL')
  const [cat, setCat] = useState('ALL')
  const [simF, setSimF] = useState('ALL')
  const [range, setRange] = useState<[string, string] | null>(null)
  const [q, setQ] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [selId, setSelId] = useState<string | null>(null)
  const [sims, setSims] = useState<Record<string, Sim>>({})
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => () => { if (timer.current) clearInterval(timer.current) }, [])

  const events = useMemo(() => MARKET_EVENTS.map((e) => ({ ...e, simulation: sims[e.id] ?? e.simulation })), [sims])
  const cats = [...new Set(MARKET_EVENTS.map((e) => e.category))]
  const list = useMemo(() => events.filter((e) => (kind === 'ALL' || e.kind === kind) && (cat === 'ALL' || e.category === cat) && (simF === 'ALL' || e.simulation.status === simF)
    && (!range || (e.at.slice(0, 10) >= range[0] && e.at.slice(0, 10) <= range[1])) && (q === '' || e.title.includes(q) || e.source.includes(q)) && (!sector || e.affectedSectors.includes(sector)))
    .sort((a, b) => b.at.localeCompare(a.at)), [events, kind, cat, simF, range, q, sector])
  const sel = events.find((e) => e.id === selId)
  const sim = sel?.simulation

  const run = () => {
    if (!sel) return
    const id = sel.id
    setSims((s) => ({ ...s, [id]: { ...sel.simulation, status: 'RUNNING', progress: 0, startedAt: '2026-11-13T15:30:04', finishedAt: null } }))
    let p = 0
    if (timer.current) clearInterval(timer.current)
    timer.current = setInterval(() => {
      p += 20
      if (p >= 100) {
        if (timer.current) clearInterval(timer.current)
        setSims((s) => ({ ...s, [id]: { ...sel.simulation, status: 'DONE', progress: 100, startedAt: '2026-11-13T15:30:04', finishedAt: '2026-11-13T15:30:14', scenarioCount: 3 } }))
        message.success('시뮬레이션이 완료되었습니다')
      } else setSims((s) => ({ ...s, [id]: { ...sel.simulation, status: 'RUNNING', progress: p, startedAt: '2026-11-13T15:30:04', finishedAt: null } }))
    }, 600)
  }

  const stockCols: TableColumnsType<AffectedStock> = [
    { title: '종목', dataIndex: 'name', render: (v: string, r) => `${v} (${r.code})` },
    { title: '방향', dataIndex: 'direction', align: 'center', render: (v: AffectedStock['direction']) => <Tag color={DIR[v][1]} style={{ marginInlineEnd: 0 }}>{DIR[v][0]}</Tag> },
    { title: '예상 영향률', dataIndex: 'impactPct', align: 'right', sorter: (a, b) => a.impactPct - b.impactPct, render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
  ]
  const docCols: TableColumnsType<EvidenceDoc> = [
    { title: '제목', dataIndex: 'title', render: (v: string) => <Typography.Link onClick={() => message.info('문서 상세는 비교용 화면에서 미구현입니다')}>{v}</Typography.Link> },
    { title: '출처', dataIndex: 'source' }, { title: '일자', dataIndex: 'date', width: 110 },
  ]
  const scenarioCard = (title: string, s: Scenario, c: string) => (
    <Tooltip title={s.narrative} placement="top">
      <Card size="small" type="inner" title={<Tag color={c} style={{ marginInlineEnd: 0 }}>{title}</Tag>} className="h-full">
        <div className="text-xl font-semibold">{formatPercent(s.probability, 0)}</div>
        <div>예상 영향 <Tx v={s.expectedImpactPct} strong>{formatChangeRate(s.expectedImpactPct)}</Tx></div>
        <Typography.Text type="secondary" className="text-xs">기간 {s.horizon}</Typography.Text>
        <Typography.Paragraph type="secondary" ellipsis={{ rows: 3 }} style={{ margin: '4px 0 0', fontSize: 12 }}>{s.narrative}</Typography.Paragraph>
      </Card>
    </Tooltip>
  )
  const waiting = sim?.status === 'QUEUED'
  const running = sim?.status === 'RUNNING'
  const failed = sim?.status === 'FAILED'
  const body = sel && sim && (waiting ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="시뮬레이션 대기 중 — 결과 없음" /> : running ? <Alert type="info" showIcon title={`분석 중 (${sim.progress}%)`} /> : null)

  return (
    <div className="flex flex-col gap-3">
      <NoticeBar text="뉴스·공시·매크로 사건을 분류하고 시나리오별 영향을 시뮬레이션합니다. 결과는 참고 정보이며 주문을 만들지 않습니다." />
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={8}>
          <Region title={<Space>사건 목록<Typography.Text type="secondary">총 {list.length}건</Typography.Text></Space>} empty={MARKET_EVENTS.length === 0} emptyText="수집된 사건이 없습니다" rows={6}>
            <Space orientation="vertical" className="mb-2 w-full" size={6}>
              <Space wrap>
                <Select style={{ width: 110 }} value={kind} onChange={setKind} options={[{ value: 'ALL', label: '출처: 전체' }, ...Object.entries(KIND_LABEL).map(([v, l]) => ({ value: v, label: l }))]} />
                <Select style={{ width: 140 }} value={cat} onChange={setCat} options={[{ value: 'ALL', label: '유형: 전체' }, ...cats.map((v) => ({ value: v, label: v }))]} />
                <Select style={{ width: 130 }} value={simF} onChange={setSimF} options={[{ value: 'ALL', label: '상태: 전체' }, ...Object.entries(SIM_STATUS_LABEL).map(([v, l]) => ({ value: v, label: l }))]} />
              </Space>
              <DatePicker.RangePicker className="w-full" onChange={(_, s) => setRange(s[0] && s[1] ? [s[0], s[1]] : null)} />
              <Input.Search allowClear placeholder="제목·매체 검색" onChange={(e) => setQ(e.target.value)} />
              {sector && <Tag closable onClose={() => setSector(null)}>영향 섹터: {sector}</Tag>}
            </Space>
            <Table<MarketEvent> size="small" rowKey="id" showHeader={false} dataSource={list} pagination={{ pageSize: 8, size: 'small', showSizeChanger: false }} locale={{ emptyText: '조건에 맞는 사건이 없습니다' }}
              onRow={(e) => ({ onClick: () => setSelId(e.id), style: { cursor: 'pointer' } })} rowClassName={(e) => (e.id === selId ? 'ant-table-row-selected' : '')}
              columns={[{ render: (_, e) => (
                <div>
                  <div className="text-xs"><Typography.Text type="secondary">{formatDateTime(e.at)}</Typography.Text></div>
                  <div className="font-medium">{e.title}</div>
                  <Space size={4} wrap><Tag color={KIND_COLOR[e.kind]} style={{ marginInlineEnd: 0 }}>{KIND_LABEL[e.kind]}</Tag><Tag style={{ marginInlineEnd: 0 }}>{e.category}</Tag><Typography.Text type="secondary" className="text-xs">{e.source}</Typography.Text><Tag color={SIM_COLOR[e.simulation.status]} style={{ marginInlineEnd: 0 }}>{SIM_STATUS_LABEL[e.simulation.status]}</Tag></Space>
                </div>) }]} />
          </Region>
        </Col>
        <Col xs={24} xl={16}>
          <div className="flex flex-col gap-3">
            <Region title="사건 상세" empty={!sel} emptyText="왼쪽에서 사건을 선택하세요" rows={3}>
              {sel && (
                <Space orientation="vertical" size={4}>
                  <Typography.Title level={5} style={{ margin: 0 }}>{sel.title}</Typography.Title>
                  <Space size={6} wrap><Typography.Text type="secondary">{formatDateTime(sel.at)}</Typography.Text><Tag color={KIND_COLOR[sel.kind]} style={{ marginInlineEnd: 0 }}>{KIND_LABEL[sel.kind]}</Tag><Typography.Text type="secondary">{sel.source}</Typography.Text><Tag style={{ marginInlineEnd: 0 }}>{sel.category}</Tag></Space>
                  <Typography.Paragraph style={{ margin: 0 }}>{sel.summary}</Typography.Paragraph>
                </Space>
              )}
            </Region>
            <Region title="시나리오" empty={!sel} emptyText="왼쪽에서 사건을 선택하세요" rows={3}>
              {sel && (body ?? (
                <Space orientation="vertical" className="w-full">
                  {failed && <Alert type="error" showIcon title="시뮬레이션이 실패했습니다" action={<Button size="small" onClick={run}>재실행</Button>} />}
                  <Row gutter={8}>
                    <Col span={8}>{scenarioCard('강세', sel.scenarios.bull, 'red')}</Col>
                    <Col span={8}>{scenarioCard('중립', sel.scenarios.neutral, 'default')}</Col>
                    <Col span={8}>{scenarioCard('약세', sel.scenarios.bear, 'blue')}</Col>
                  </Row>
                  <div className="flex overflow-hidden" style={{ height: 14, borderRadius: 4 }} title="시나리오 확률 합 100%">
                    <div style={{ width: `${sel.scenarios.bull.probability}%`, background: color.up }} />
                    <div style={{ width: `${sel.scenarios.neutral.probability}%`, background: color.flat }} />
                    <div style={{ width: `${sel.scenarios.bear.probability}%`, background: color.down }} />
                  </div>
                  <Typography.Text type="secondary" className="text-xs">강세 {sel.scenarios.bull.probability}% · 중립 {sel.scenarios.neutral.probability}% · 약세 {sel.scenarios.bear.probability}% (합 100)</Typography.Text>
                </Space>
              ))}
            </Region>
            <Row gutter={[12, 12]}>
              <Col xs={24} lg={12}>
                <Region title="영향 대상" empty={!sel} emptyText="왼쪽에서 사건을 선택하세요" rows={3}>
                  {sel && (body ?? (
                    <Space orientation="vertical" className="w-full">
                      <Space wrap size={4}><Typography.Text type="secondary">영향 섹터</Typography.Text>{sel.affectedSectors.map((s) => <Tag.CheckableTag key={s} checked={sector === s} onChange={() => setSector(sector === s ? null : s)}>{s}</Tag.CheckableTag>)}</Space>
                      <Table<AffectedStock> size="small" rowKey="code" pagination={false} columns={stockCols} dataSource={sel.affectedStocks} onRow={(r) => ({ onClick: () => nav('chart', r.code), style: { cursor: 'pointer' } })} />
                    </Space>
                  ))}
                </Region>
              </Col>
              <Col xs={24} lg={12}>
                <Region title="근거 문서" empty={!sel} emptyText="왼쪽에서 사건을 선택하세요" rows={3}>
                  {sel && <Table<EvidenceDoc> size="small" rowKey="title" pagination={false} columns={docCols} dataSource={sel.evidenceDocs} />}
                </Region>
              </Col>
            </Row>
            <Region title="시뮬레이션 상태" empty={!sel} emptyText="왼쪽에서 사건을 선택하세요" rows={3}>
              {sel && sim && (
                <Space orientation="vertical" className="w-full">
                  {failed && <Alert type="error" showIcon title="시뮬레이션 실행 중 오류가 발생했습니다" action={<Button size="small" onClick={run}>재실행</Button>} />}
                  <Descriptions size="small" column={{ xs: 1, md: 2 }} items={[
                    { key: 's', label: '상태', children: <Tag color={SIM_COLOR[sim.status]} style={{ marginInlineEnd: 0 }}>{SIM_STATUS_LABEL[sim.status]}</Tag> },
                    { key: 'e', label: '엔진', children: sim.engine }, { key: 'a', label: '시작', children: sim.startedAt ? formatDateTime(sim.startedAt) : '-' },
                    { key: 'b', label: '종료', children: sim.finishedAt ? formatDateTime(sim.finishedAt) : '-' }, { key: 'c', label: '시나리오 생성 수', children: `${sim.scenarioCount}개` },
                  ]} />
                  <Progress percent={sim.progress} status={failed ? 'exception' : running ? 'active' : sim.status === 'DONE' ? 'success' : 'normal'} />
                  <Button type="primary" disabled={running} loading={running} onClick={run}>{running ? '분석 중…' : sim.status === 'DONE' || failed ? '시뮬레이션 재실행' : '시뮬레이션 실행'}</Button>
                </Space>
              )}
            </Region>
          </div>
        </Col>
      </Row>
    </div>
  )
}
