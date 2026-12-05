import { useMemo, useState } from 'react'
import { Alert, App as AntApp, Button, Card, Col, Collapse, Descriptions, Input, Modal, Row, Segmented, Select, Space, Steps, Table, Tabs, Tag, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { CopyOutlined } from '@ant-design/icons'
import { ACCOUNTS, SIGNAL_LOGS, STOCKS, getStock, strategyDslJson, type SignalLog, type SignalValidation, type Strategy } from '../shared/data'
import { APPROVAL_LABEL, CREATOR_LABEL, ENGINE_LABEL, VALIDATION_LABEL, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatCount } from '../shared/format'
import { ApprovalTag, EngineTag, Kpi, NoticeBar, OrderableTag, Region, SideTag, StatusTag } from '../ui/common'
import { KIND_LABEL } from '../ui/labels'
import { useApp, useTones } from '../ui/ctx'

const NOTICE = 'AI는 주문을 직접 실행하지 않습니다. 승인된 전략만 운영됩니다.'
const APPROVAL_STEPS = ['CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING'] as const
const VAL_COLOR: Record<SignalValidation, string> = { PASSED: 'success', REJECTED_RISK: 'error', REJECTED_DUPLICATE: 'warning', REJECTED_NOT_ORDERABLE: 'default' }
const accName = (id: string | null) => (id ? ACCOUNTS.find((a) => a.id === id)?.name ?? id : '-')
const all = <T extends string>(arr: T[], label: (v: T) => string) => [{ value: 'ALL', label: '전체' }, ...arr.map((v) => ({ value: v, label: label(v) }))]

interface F { approval: string; engine: string; creator: string; kind: string; family: string; q: string }

function whyBlocked(s: Strategy): string | null {
  if (s.approval !== 'OPERATING') {
    if (s.approval === 'INACTIVE') return '비활성 전략입니다. 비활성 전략은 주문을 만들지 않습니다'
    return '승인 전 전략입니다. 승인되기 전에는 주문이 생성되지 않습니다'
  }
  if (s.engine === 'PAUSED') return '엔진이 일시정지 상태입니다'
  if (s.engine !== 'RUNNING') return '엔진이 실행 중이 아닙니다'
  return null
}

function Lineage({ strategies, selectedId, onSelect }: { strategies: Strategy[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const families = [...new Set(strategies.map((s) => s.family))]
  return (
    <Space orientation="vertical" className="w-full" size={12}>
      {families.map((fam) => {
        const vs = strategies.filter((s) => s.family === fam).sort((a, b) => a.version - b.version)
        const cur = vs.findIndex((v) => v.id === selectedId)
        return (
          <Card key={fam} size="small" type="inner" title={`${vs[0].familyName} (${fam})`}>
            <Steps size="small" current={cur >= 0 ? cur : undefined} onChange={(i) => onSelect(vs[i].id)}
              items={vs.map((v) => ({ title: `v${v.version}`, subTitle: v.parentId ? `← ${v.parentId}` : '최초', content: <Space orientation="vertical" size={2}><ApprovalTag status={v.approval} /><Typography.Text type="secondary" className="text-xs">{v.name}</Typography.Text></Space> }))} />
          </Card>
        )
      })}
    </Space>
  )
}

function SignalSteps({ l }: { l: SignalLog }) {
  const passed = l.validation === 'PASSED'
  const filled = l.orderStatus === 'FILLED' || l.orderStatus === 'PARTIAL'
  return (
    <div>
      <Steps size="small" status={passed ? 'finish' : 'error'} current={passed ? (filled ? 3 : 2) : 1}
        items={[
          { title: 'signal', content: l.rule },
          { title: 'Spring 검증', content: '주문 가능 여부·리스크·중복', status: passed ? 'finish' : 'error' },
          { title: '모의 주문 생성', content: l.orderId ?? '생성 안 됨', status: passed ? 'finish' : 'wait' },
          { title: '포트폴리오 반영', content: filled ? '반영됨' : passed ? '체결 대기' : '해당 없음', status: filled ? 'finish' : 'wait' },
        ]} />
      {!passed && <Alert className="mt-2" type="warning" showIcon title={`차단 사유: ${l.rejectReason ?? VALIDATION_LABEL[l.validation]}`} />}
    </div>
  )
}

export default function StrategyScreen({ initialEngine }: { initialEngine?: string }) {
  const { strategies, approveStrategy, deactivateStrategy, toggleEngine } = useApp()
  const { message } = AntApp.useApp()
  const { token } = useTones()
  const [f, setF] = useState<F>({ approval: 'ALL', engine: initialEngine ?? 'ALL', creator: 'ALL', kind: 'ALL', family: 'ALL', q: '' })
  const [view, setView] = useState<'list' | 'lineage'>('list')
  const [selId, setSelId] = useState<string | null>(null)
  const [dslOpen, setDslOpen] = useState(['dsl'])
  const [confirm, setConfirm] = useState(false)
  const [logVal, setLogVal] = useState('ALL')
  const [logCode, setLogCode] = useState<string | undefined>()
  const [logPeriod, setLogPeriod] = useState<'today' | 'week'>('week')
  const [logAll, setLogAll] = useState(false)

  const families = [...new Map(strategies.map((s) => [s.family, s.familyName])).entries()]
  const rows = useMemo(() => strategies.filter((s) => (f.approval === 'ALL' || s.approval === f.approval) && (f.engine === 'ALL' || s.engine === f.engine) && (f.creator === 'ALL' || s.creator === f.creator)
    && (f.kind === 'ALL' || s.kind === f.kind) && (f.family === 'ALL' || s.family === f.family) && (f.q === '' || s.name.includes(f.q)))
    .sort((a, b) => a.family.localeCompare(b.family) || a.version - b.version), [strategies, f])
  const sel = strategies.find((s) => s.id === selId) ?? null
  const logs24 = SIGNAL_LOGS.filter((l) => l.at >= '2026-11-12T15:30:00').length
  const logs = useMemo(() => SIGNAL_LOGS.filter((l) => (!sel || !logAll ? (!sel || l.strategyId === sel.id) : true) && (logVal === 'ALL' || l.validation === logVal) && (!logCode || l.code === logCode)
    && l.at >= (logPeriod === 'today' ? '2026-11-13' : '2026-11-06')), [sel, logAll, logVal, logCode, logPeriod])
  const blocked = sel ? whyBlocked(sel) : null

  const cols: TableColumnsType<Strategy> = [
    { title: '전략명', dataIndex: 'name', fixed: 'left', width: 250, sorter: (a, b) => a.name.localeCompare(b.name), render: (_, s) => <div className="leading-tight"><div className="font-medium">{s.name}</div><Typography.Text type="secondary" className="text-xs">{KIND_LABEL[s.kind]}</Typography.Text></div> },
    { title: '전략 family', dataIndex: 'familyName', width: 150 },
    { title: '버전', dataIndex: 'version', align: 'center', width: 70, sorter: (a, b) => a.version - b.version, render: (v: number) => `v${v}` },
    { title: '부모 버전', key: 'parent', align: 'center', width: 120, render: (_, s) => (s.parentId ? `v${s.parentVersion} ← ${s.parentId}` : '-') },
    { title: '규칙 종류', dataIndex: 'kind', align: 'center', width: 130, render: (v: Strategy['kind']) => KIND_LABEL[v] },
    { title: '생성 주체', dataIndex: 'creator', align: 'center', width: 90, render: (v: Strategy['creator']) => <Tag style={{ marginInlineEnd: 0 }}>{CREATOR_LABEL[v]}</Tag> },
    { title: '승인 상태', dataIndex: 'approval', align: 'center', width: 100, render: (_, s) => <ApprovalTag status={s.approval} /> },
    { title: '엔진 상태', dataIndex: 'engine', align: 'center', width: 100, render: (_, s) => <EngineTag state={s.engine} /> },
    { title: '주문 가능', key: 'ord', align: 'center', width: 170, render: (_, s) => <OrderableTag approval={s.approval} engine={s.engine} /> },
    { title: '대상 계좌', dataIndex: 'accountId', width: 160, render: (v: string | null) => accName(v) },
    { title: '최근 signal', dataIndex: 'lastSignalAt', width: 140, sorter: (a, b) => (a.lastSignalAt ?? '').localeCompare(b.lastSignalAt ?? ''), render: (v: string | null) => (v ? formatDateTime(v) : '-') },
    { title: '24시간 signal', dataIndex: 'signals24h', align: 'right', width: 110, fixed: 'right', sorter: (a, b) => a.signals24h - b.signals24h, render: (v: number) => formatInt(v) },
  ]
  const logCols: TableColumnsType<SignalLog> = [
    { title: '시각', dataIndex: 'at', width: 150, defaultSortOrder: 'descend', sorter: (a, b) => a.at.localeCompare(b.at), render: (v: string) => v.replace('T', ' ').slice(0, 19) },
    { title: '전략명', dataIndex: 'strategyName', width: 200 },
    { title: '종목', dataIndex: 'name', width: 110 },
    { title: '구분', dataIndex: 'side', align: 'center', width: 70, render: (_, l) => <SideTag side={l.side} /> },
    { title: '조건', dataIndex: 'rule', width: 220 },
    { title: '기준가', dataIndex: 'triggerPrice', align: 'right', width: 110, render: (v: number) => formatKRW(v) },
    { title: '수량', dataIndex: 'qty', align: 'right', width: 70, render: (v: number) => formatInt(v) },
    { title: '검증 결과', dataIndex: 'validation', align: 'center', width: 130, render: (v: SignalValidation) => <Tag color={VAL_COLOR[v]} style={{ marginInlineEnd: 0 }}>{VALIDATION_LABEL[v]}</Tag> },
    { title: '사유', dataIndex: 'rejectReason', width: 260, render: (v: string | null) => v ?? '-' },
    { title: '생성 주문', key: 'ord', width: 170, render: (_, l) => (l.orderId ? <Space size={4}>{l.orderId}{l.orderStatus && <StatusTag status={l.orderStatus} />}</Space> : '-') },
    { title: '지연', dataIndex: 'latencyMs', align: 'right', width: 80, sorter: (a, b) => a.latencyMs - b.latencyMs, render: (v: number) => formatMs(v) },
  ]

  const dslBlock = sel ? (
    <div>
      <Descriptions size="small" column={1} bordered className="mb-2" items={[
        { key: '1', label: '진입 조건', children: sel.dsl.entry ? `${sel.dsl.entry.rule} ${JSON.stringify(sel.dsl.entry.params)}` : '없음 (청산 전용)' },
        { key: '2', label: '청산 조건', children: sel.dsl.exit.map((r) => `${r.rule} ${JSON.stringify(r.params)}`).join(' / ') },
        { key: '3', label: '포지션 크기', children: `${sel.dsl.positionSize.mode === 'FIXED_AMOUNT' ? '고정 금액' : '자산 대비 %'} ${formatInt(sel.dsl.positionSize.value)}` },
        { key: '4', label: '보유 기간', children: `최대 ${sel.dsl.holdingPeriod.maxDays}일` },
        { key: '5', label: '리스크 제한', children: `주문당 ${formatKRW(sel.riskLimits.maxOrderAmount)} · 종목 ${sel.riskLimits.maxPositionWeight}% · 일 ${sel.riskLimits.dailyMaxOrders}건` },
      ]} />
      <Collapse activeKey={dslOpen} onChange={(k) => setDslOpen(k as string[])} items={[{ key: 'dsl', label: '전략 DSL (JSON)',
        extra: <Button size="small" icon={<CopyOutlined />} onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(strategyDslJson(sel)); message.success('DSL을 복사했습니다') }}>복사</Button>,
        children: <pre style={{ margin: 0, maxHeight: 280, overflow: 'auto', fontFamily: token.fontFamilyCode, fontSize: 12, background: token.colorFillQuaternary, padding: 8, borderRadius: token.borderRadius }}>{strategyDslJson(sel)}</pre> }]} />
    </div>
  ) : null

  const approvalIdx = sel ? APPROVAL_STEPS.indexOf(sel.approval as (typeof APPROVAL_STEPS)[number]) : 0
  return (
    <div className="flex flex-col gap-3">
      <NoticeBar text={NOTICE} />
      <Region title="엔진 요약" rows={2}>
        <Row gutter={[16, 8]}>
          <Col xs={12} md={8} xl={4}><Kpi title="전체 전략">{formatCount(strategies.length, '개')}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="운영중">{formatCount(strategies.filter((s) => s.approval === 'OPERATING').length, '개')}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="승인 대기">{formatCount(strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length, '개')}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="엔진 실행 중">{formatCount(strategies.filter((s) => s.engine === 'RUNNING').length, '개')}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="최근 24시간 signal">{formatCount(logs24)}</Kpi></Col>
        </Row>
      </Region>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={15}>
          <Region title="전략 목록" empty={strategies.length === 0} emptyText="등록된 전략이 없습니다" emptyAction={<Button type="primary">전략 등록</Button>}
            extra={<Segmented size="small" value={view} onChange={(v) => setView(v as typeof view)} options={[{ value: 'list', label: '목록' }, { value: 'lineage', label: '버전 계보' }]} />}>
            <Space wrap className="mb-2">
              <Select style={{ width: 130 }} value={f.approval} onChange={(v) => setF({ ...f, approval: v })} options={all(['CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING', 'INACTIVE'], (v) => `승인: ${APPROVAL_LABEL[v]}`)} />
              <Select style={{ width: 130 }} value={f.engine} onChange={(v) => setF({ ...f, engine: v })} options={all(['RUNNING', 'PAUSED', 'STOPPED', 'NOT_DEPLOYED'], (v) => `엔진: ${ENGINE_LABEL[v]}`)} />
              <Select style={{ width: 120 }} value={f.creator} onChange={(v) => setF({ ...f, creator: v })} options={all(['LLM', 'USER'], (v) => `주체: ${CREATOR_LABEL[v]}`)} />
              <Select style={{ width: 150 }} value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={all(Object.keys(KIND_LABEL), (v) => KIND_LABEL[v as keyof typeof KIND_LABEL])} />
              <Select style={{ width: 160 }} value={f.family} onChange={(v) => setF({ ...f, family: v })} options={[{ value: 'ALL', label: '전체 family' }, ...families.map(([id, n]) => ({ value: id, label: n }))]} />
              <Input.Search allowClear placeholder="전략명 검색" style={{ width: 170 }} onChange={(e) => setF({ ...f, q: e.target.value })} />
            </Space>
            {view === 'list' ? (
              <Table<Strategy> size="small" rowKey="id" columns={cols} dataSource={rows} pagination={false} scroll={{ x: 1650 }} sticky
                locale={{ emptyText: '조건에 맞는 전략이 없습니다' }}
                rowSelection={{ type: 'radio', selectedRowKeys: selId ? [selId] : [], onChange: (k) => setSelId(String(k[0])), columnWidth: 36 }}
                onRow={(s) => ({ onClick: () => setSelId(s.id) })} />
            ) : <Lineage strategies={rows} selectedId={selId} onSelect={setSelId} />}
          </Region>
        </Col>
        <Col xs={24} xl={9}>
          <Region title={sel ? `${sel.name}` : '전략 상세'} empty={!sel} emptyText="왼쪽에서 전략을 선택하세요" rows={6}>
            {sel && (
              <Tabs size="small" items={[
                { key: 'ov', label: '개요', children: (
                  <Space orientation="vertical" className="w-full" size={10}>
                    <Steps size="small" current={approvalIdx} status={sel.approval === 'INACTIVE' ? 'error' : undefined}
                      items={APPROVAL_STEPS.map((a) => ({ title: APPROVAL_LABEL[a] }))} />
                    {blocked && <Alert type="error" showIcon title={<span><strong>주문 불가</strong> — {blocked}</span>} />}
                    <Descriptions size="small" bordered column={1} items={[
                      { key: 'n', label: '전략명', children: sel.name }, { key: 'f', label: 'family', children: `${sel.familyName} (${sel.family})` },
                      { key: 'v', label: '버전', children: `v${sel.version}` }, { key: 'p', label: '부모 버전', children: sel.parentId ? `v${sel.parentVersion} ← ${sel.parentId}` : '-' },
                      { key: 'c', label: '생성 주체', children: CREATOR_LABEL[sel.creator] }, { key: 'd', label: '생성일', children: sel.createdAt },
                      { key: 'r', label: '변경 이유', children: sel.changeReason }, { key: 'a', label: '승인 상태', children: <ApprovalTag status={sel.approval} /> },
                      { key: 'b', label: '승인자·승인일', children: sel.approvedBy ? `${sel.approvedBy} · ${sel.approvedAt}` : '승인 전' },
                      { key: 'e', label: '엔진 상태', children: <EngineTag state={sel.engine} /> },
                      { key: 'u', label: '대상 종목', children: <Space size={4} wrap>{sel.universe.map((c) => <Tag key={c} style={{ marginInlineEnd: 0 }}>{getStock(c).name}</Tag>)}</Space> },
                      { key: 'o', label: '주문 가능 여부', children: <OrderableTag approval={sel.approval} engine={sel.engine} /> },
                    ]} />
                  </Space>) },
                { key: 'risk', label: '리스크 제한', children: (
                  <Table size="small" rowKey="k" pagination={false} dataSource={[
                    { k: 'a', n: '주문당 최대 금액', v: formatKRW(sel.riskLimits.maxOrderAmount) }, { k: 'b', n: '종목 최대 비중', v: formatPercent(sel.riskLimits.maxPositionWeight, 0) },
                    { k: 'c', n: '일일 최대 주문 수', v: formatCount(sel.riskLimits.dailyMaxOrders) }, { k: 'd', n: '중복 차단 구간', v: `${sel.riskLimits.duplicateWindowSec}초` },
                    { k: 'e', n: '전략 손실 한도', v: formatPercent(sel.riskLimits.maxLossRate, 1) },
                  ]} columns={[{ title: '항목', dataIndex: 'n' }, { title: '값 (읽기 전용)', dataIndex: 'v', align: 'right' }]}
                  footer={() => <Button size="small" disabled>편집</Button>} />) },
                { key: 'dsl', label: '전략 DSL', children: dslBlock },
                { key: 'ver', label: '버전 이력', children: (
                  <Table size="small" rowKey="id" pagination={false} dataSource={strategies.filter((s) => s.family === sel.family).sort((a, b) => a.version - b.version)} columns={[
                    { title: '버전', dataIndex: 'version', render: (v: number) => `v${v}` }, { title: '생성 주체', dataIndex: 'creator', render: (v: Strategy['creator']) => CREATOR_LABEL[v] },
                    { title: '생성일', dataIndex: 'createdAt' }, { title: '변경 이유', dataIndex: 'changeReason' }, { title: '승인 상태', dataIndex: 'approval', render: (_, s) => <ApprovalTag status={s.approval} /> },
                  ]} />) },
              ]} />
            )}
            {sel && (
              <Card size="small" type="inner" title={<Space>사람 전용 작업<Tag style={{ marginInlineEnd: 0 }}>AI 실행 불가</Tag></Space>} className="mt-2">
                <Space wrap>
                  <Tooltip title={sel.approval === 'PENDING_APPROVAL' ? undefined : '승인 대기 상태에서만 승인할 수 있습니다'}><span><Button type="primary" disabled={sel.approval !== 'PENDING_APPROVAL'} onClick={() => setConfirm(true)}>승인</Button></span></Tooltip>
                  <Tooltip title={sel.approval === 'OPERATING' ? undefined : '운영중 전략만 비활성화할 수 있습니다'}><span><Button danger disabled={sel.approval !== 'OPERATING'} onClick={() => { deactivateStrategy(sel.id); message.success('전략을 비활성화했습니다') }}>비활성화</Button></span></Tooltip>
                  <Tooltip title={sel.approval === 'OPERATING' ? undefined : '운영중 전략만 엔진을 제어할 수 있습니다'}><span><Button disabled={sel.approval !== 'OPERATING'} onClick={() => toggleEngine(sel.id)}>{sel.engine === 'RUNNING' ? '엔진 일시정지' : '엔진 재개'}</Button></span></Tooltip>
                </Space>
              </Card>
            )}
          </Region>
        </Col>
      </Row>
      <Region title={sel && !logAll ? `signal·자동 주문 로그 — ${sel.name}` : 'signal·자동 주문 로그'} empty={logs.length === 0} emptyText="signal이 없습니다"
        extra={<Space wrap>
          {sel && <Segmented size="small" value={logAll ? 'all' : 'sel'} onChange={(v) => setLogAll(v === 'all')} options={[{ value: 'sel', label: '선택 전략' }, { value: 'all', label: '전체 전략' }]} />}
          <Select size="small" style={{ width: 150 }} value={logVal} onChange={setLogVal} options={[{ value: 'ALL', label: '검증 결과: 전체' }, ...Object.entries(VALIDATION_LABEL).map(([v, l]) => ({ value: v, label: l }))]} />
          <Select size="small" style={{ width: 150 }} allowClear showSearch optionFilterProp="label" placeholder="종목" value={logCode} onChange={setLogCode} options={STOCKS.map((s) => ({ value: s.code, label: s.name }))} />
          <Segmented size="small" value={logPeriod} onChange={(v) => setLogPeriod(v as typeof logPeriod)} options={[{ value: 'today', label: '오늘' }, { value: 'week', label: '1주' }]} />
        </Space>}>
        <Table<SignalLog> size="small" rowKey="id" columns={logCols} dataSource={logs} scroll={{ x: 1700 }} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: (t) => `총 ${t}건` }}
          expandable={{ expandedRowRender: (l) => <SignalSteps l={l} />, expandRowByClick: true }} />
      </Region>
      <Modal title="전략 승인 확인" open={confirm} okText="승인 확정" cancelText="취소" onCancel={() => setConfirm(false)}
        onOk={() => { if (sel) { approveStrategy(sel.id, '사용자(본인)'); message.success(`«${sel.name}» 전략이 승인되어 운영을 시작합니다`) } setConfirm(false) }}>
        {sel && (
          <Space orientation="vertical" className="w-full">
            <Alert type="warning" showIcon title="승인하면 이 전략이 실시간 운영 대상이 됩니다" />
            <Descriptions size="small" bordered column={1} items={[
              { key: '1', label: '전략명', children: sel.name }, { key: '2', label: '대상 계좌', children: accName(sel.accountId) },
              { key: '3', label: '리스크 제한', children: `주문당 ${formatKRW(sel.riskLimits.maxOrderAmount)} · 종목 ${sel.riskLimits.maxPositionWeight}% · 일 ${sel.riskLimits.dailyMaxOrders}건` },
            ]} />
          </Space>
        )}
      </Modal>
    </div>
  )
}
