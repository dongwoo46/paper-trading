import { useMemo, useState } from 'react'
import { Alert, App as AntApp, Button, Col, Descriptions, Empty, Input, Modal, Progress, Row, Space, Spin, Table, Tabs, Tag, Timeline, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { ACCOUNTS, strategyDslJson, type AiCandidate, type CandidateStatus, type EvidenceItem, type Revision } from '../shared/data'
import { APPROVAL_LABEL, formatChangeRate, formatDateTime, formatKRW, formatPercent, formatRatio } from '../shared/format'
import { ApprovalTag, Kpi, NoticeBar, Region, Tx } from '../ui/common'
import { useApp, useTones } from '../ui/ctx'

const RESULT = { IMPROVED: ['success', '개선'], NO_CHANGE: ['default', '변화 없음'], REVERTED: ['warning', '되돌림'] } as const
const FILTERS: ('ALL' | CandidateStatus)[] = ['ALL', 'CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING', 'REJECTED']
const disabledReason = (s: CandidateStatus): string => ({
  CANDIDATE: '검증 대기 중이라 승인할 수 없습니다', VALIDATING: '검증 중이라 승인할 수 없습니다', PENDING_APPROVAL: '', OPERATING: '이미 승인되어 운영 중입니다', INACTIVE: '비활성 전략입니다', REJECTED: '반려된 후보입니다',
} as Record<CandidateStatus, string>)[s]

export default function ResearchScreen() {
  const { candidates, strategies, decideCandidate } = useApp()
  const { message } = AntApp.useApp()
  const { token } = useTones()
  const [filter, setFilter] = useState<'ALL' | CandidateStatus>('ALL')
  const [selId, setSelId] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [confirm, setConfirm] = useState(false)
  const list = useMemo(() => candidates.filter((c) => filter === 'ALL' || c.status === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [candidates, filter])
  const sel: AiCandidate | undefined = candidates.find((c) => c.id === selId)
  const linked = sel?.linkedStrategyId ? strategies.find((s) => s.id === sel.linkedStrategyId) : undefined
  const bt = sel?.backtest

  const evCols: TableColumnsType<EvidenceItem> = [
    { title: '유형', dataIndex: 'kind', width: 120, render: (v: string) => <Tag style={{ marginInlineEnd: 0 }}>{v}</Tag> },
    { title: '제목', dataIndex: 'title' }, { title: '일자', dataIndex: 'date', width: 110 },
    { title: '관련도(%)', dataIndex: 'relevance', align: 'right', width: 110, sorter: (a, b) => a.relevance - b.relevance, render: (v: number) => formatPercent(v, 0) },
  ]
  const revCols: TableColumnsType<Revision> = [
    { title: '회차', dataIndex: 'no', align: 'center', width: 70 }, { title: '시각', dataIndex: 'at', width: 140, render: (v: string) => formatDateTime(v) },
    { title: '변경 내용', dataIndex: 'change' }, { title: '변경 이유', dataIndex: 'reason' },
    { title: '샤프 전→후', key: 'sh', align: 'right', width: 110, render: (_, r) => `${formatRatio(r.sharpeBefore)} → ${formatRatio(r.sharpeAfter)}` },
    { title: '결과', dataIndex: 'result', align: 'center', width: 90, render: (v: Revision['result']) => <Tag color={RESULT[v][0]} style={{ marginInlineEnd: 0 }}>{RESULT[v][1]}</Tag> },
  ]

  const tabs = sel && [
    { key: 'why', label: '근거·설명', children: (
      <Space orientation="vertical" className="w-full">
        <Typography.Paragraph style={{ margin: 0 }}>{sel.rationale}</Typography.Paragraph>
        {sel.evidence.length === 0 ? <Alert type="warning" showIcon title="근거 없는 전략은 제안되지 않습니다" /> : <Table size="small" rowKey="title" pagination={false} columns={evCols} dataSource={sel.evidence} />}
      </Space>) },
    { key: 'bt', label: '백테스트·리스크', children: sel.status === 'CANDIDATE' ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="검증 대기 — 백테스트 결과 없음" /> : sel.status === 'VALIDATING' ? (
      <Space orientation="vertical" className="w-full"><Alert type="info" showIcon title={<Space><Spin size="small" />검증 진행 중</Space>} />
        <Typography.Text type="secondary">검증이 끝나면 백테스트 결과와 리스크 요약이 표시됩니다.</Typography.Text></Space>
    ) : (
      <Space orientation="vertical" className="w-full" size={12}>
        <Row gutter={[16, 10]}>
          <Col xs={12} md={6}><Kpi title="기간">{bt!.period}</Kpi></Col>
          <Col xs={12} md={6}><Kpi title="누적수익률"><Tx v={bt!.totalReturn}>{formatChangeRate(bt!.totalReturn)}</Tx></Kpi></Col>
          <Col xs={12} md={6}><Kpi title="baseline 수익률"><Tx v={bt!.baselineReturn}>{formatChangeRate(bt!.baselineReturn)}</Tx></Kpi></Col>
          <Col xs={12} md={6}><Kpi title="MDD">{formatPercent(bt!.mdd)}</Kpi></Col>
          <Col xs={12} md={6}><Kpi title="샤프">{formatRatio(bt!.sharpe)}</Kpi></Col>
          <Col xs={12} md={6}><Kpi title="승률">{formatPercent(bt!.winRate)}</Kpi></Col>
          <Col xs={12} md={6}><Kpi title="손익비">{formatRatio(bt!.payoffRatio)}</Kpi></Col>
          <Col xs={12} md={6}><Kpi title="회전율" sub={<>baseline 대비 <Tx v={bt!.totalReturn - bt!.baselineReturn}>{`${bt!.totalReturn - bt!.baselineReturn > 0 ? '+' : ''}${(bt!.totalReturn - bt!.baselineReturn).toFixed(2)}%p`}</Tx></>}>{formatPercent(bt!.turnover, 0)}</Kpi></Col>
        </Row>
        <div><Typography.Text strong>리스크 요약</Typography.Text><ul className="m-0 pl-5">{sel.riskSummary.map((r) => <li key={r}>{r}</li>)}</ul></div>
      </Space>) },
    { key: 'loop', label: '자동 수정 루프', children: (
      <Space orientation="vertical" className="w-full">
        <div><Typography.Text>수정 {sel.revisionLoop.used} / 최대 {sel.revisionLoop.maxRevisions}회, 변경 범위 ±{sel.revisionLoop.maxParamChangePct}% 이내</Typography.Text>
          <Progress percent={Math.round((sel.revisionLoop.used / sel.revisionLoop.maxRevisions) * 100)} size="small" status={sel.revisionLoop.used >= sel.revisionLoop.maxRevisions ? 'exception' : 'active'} format={() => `${sel.revisionLoop.used}/${sel.revisionLoop.maxRevisions}`} /></div>
        {sel.revisionLoop.used >= sel.revisionLoop.maxRevisions && <Alert type="warning" showIcon title="수정 횟수 한도 도달 — 루프 종료" />}
        <Table size="small" rowKey="no" pagination={false} columns={revCols} dataSource={sel.revisionLoop.revisions} locale={{ emptyText: '수정 이력이 없습니다' }} />
      </Space>) },
    { key: 'dsl', label: '전략 DSL', children: linked ? <pre style={{ margin: 0, maxHeight: 320, overflow: 'auto', fontFamily: token.fontFamilyCode, fontSize: 12, background: token.colorFillQuaternary, padding: 8, borderRadius: token.borderRadius }}>{strategyDslJson(linked)}</pre> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="DSL 없음(반려됨)" /> },
    { key: 'ver', label: '버전 이력', children: <Timeline items={[...sel.versions].reverse().map((v) => ({ color: v.by === 'USER' ? 'green' : 'blue', content: <div><strong>v{v.version}</strong> <Tag style={{ marginInlineEnd: 0 }}>{v.by === 'USER' ? '사용자' : v.by}</Tag><div><Typography.Text type="secondary" className="text-xs">{formatDateTime(v.at)}</Typography.Text></div><div>{v.note}</div></div> }))} /> },
  ]
  const canDecide = sel?.status === 'PENDING_APPROVAL'

  return (
    <div className="flex flex-col gap-3">
      <NoticeBar text="AI는 전략 후보와 근거만 제안합니다. 주문은 사람이 승인한 전략만 실행합니다." />
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={8}>
          <Region title="후보 목록" empty={candidates.length === 0} emptyText="제안된 후보가 없습니다" rows={6}>
            <Space wrap className="mb-2">
              {FILTERS.map((s) => <Tag.CheckableTag key={s} checked={filter === s} onChange={() => setFilter(s)}>{s === 'ALL' ? '전체' : APPROVAL_LABEL[s]}</Tag.CheckableTag>)}
            </Space>
            <Table<AiCandidate> size="small" rowKey="id" showHeader={false} pagination={false} dataSource={list} locale={{ emptyText: '조건에 맞는 후보가 없습니다' }}
              onRow={(c) => ({ onClick: () => { setSelId(c.id); setComment('') }, style: { cursor: 'pointer' } })} rowClassName={(c) => (c.id === selId ? 'ant-table-row-selected' : '')}
              columns={[{ render: (_, c) => (
                <div>
                  <div className="flex items-center justify-between gap-2"><strong>{c.title}</strong><ApprovalTag status={c.status} /></div>
                  <div className="text-xs"><Typography.Text type="secondary">{c.createdAt} · 수정 {c.revisionLoop.used}/{c.revisionLoop.maxRevisions}</Typography.Text></div>
                  <div className="text-xs">{c.status === 'CANDIDATE' ? <Typography.Text type="secondary">검증 대기</Typography.Text> : c.status === 'VALIDATING' ? <Typography.Text type="secondary">검증 진행 중</Typography.Text> : <>누적 <Tx v={c.backtest.totalReturn}>{formatChangeRate(c.backtest.totalReturn)}</Tx> · MDD {formatPercent(c.backtest.mdd)}</>}</div>
                </div>) }]} />
          </Region>
        </Col>
        <Col xs={24} xl={16}>
          <Region title={sel ? sel.title : '후보 상세'} empty={!sel} emptyText="왼쪽에서 후보를 선택하세요" rows={6}>
            {sel && <Tabs size="small" items={tabs} />}
            {sel && (
              <div className="mt-2 rounded p-3" style={{ border: `1px solid ${token.colorBorderSecondary}`, background: token.colorFillQuaternary }}>
                <Typography.Text strong>승인·반려</Typography.Text>
                {canDecide ? (
                  <Space orientation="vertical" className="mt-2 w-full">
                    <Input.TextArea rows={2} placeholder="의견 (여러 줄 입력 가능)" value={comment} onChange={(e) => setComment(e.target.value)} />
                    <Space wrap>
                      <Button type="primary" onClick={() => setConfirm(true)}>승인</Button>
                      <Button danger onClick={() => { decideCandidate(sel.id, 'REJECTED', comment); message.info('후보를 반려했습니다') }}>반려</Button>
                      <Typography.Text type="secondary">승인하면 이 전략이 실시간 운영 대상이 됩니다</Typography.Text>
                    </Space>
                  </Space>
                ) : (
                  <Space orientation="vertical" className="mt-2 w-full">
                    <Space wrap><Button type="primary" disabled>승인</Button><Button danger disabled>반려</Button><Typography.Text type="secondary">{disabledReason(sel.status)}</Typography.Text></Space>
                    {sel.humanDecision.state !== 'PENDING' && (
                      <Descriptions size="small" column={3} items={[
                        { key: 's', label: '결정', children: sel.humanDecision.state === 'APPROVED' ? <Tag color="success">승인</Tag> : <Tag color="error">반려</Tag> },
                        { key: 'b', label: '승인자', children: sel.humanDecision.by ?? '-' }, { key: 'a', label: '시각', children: sel.humanDecision.at ? formatDateTime(sel.humanDecision.at) : '-' },
                        { key: 'c', label: '의견', span: 3, children: sel.humanDecision.comment ?? '-' },
                      ]} />
                    )}
                  </Space>
                )}
              </div>
            )}
          </Region>
        </Col>
      </Row>
      <Modal title="전략 승인 확인" open={confirm} okText="승인 확정" cancelText="취소" onCancel={() => setConfirm(false)}
        onOk={() => { if (sel) { decideCandidate(sel.id, 'APPROVED', comment); message.success(`«${sel.title}» 승인 완료`) } setConfirm(false) }}>
        {sel && linked && (
          <Space orientation="vertical" className="w-full">
            <Alert type="warning" showIcon title="승인하면 이 전략이 실시간 운영 대상이 됩니다" />
            <Descriptions size="small" bordered column={1} items={[
              { key: '1', label: '전략명', children: sel.title },
              { key: '2', label: '대상 계좌', children: linked.accountId ? ACCOUNTS.find((a) => a.id === linked.accountId)?.name : '운영 시 선택 계좌' },
              { key: '3', label: '리스크 제한', children: `주문당 ${formatKRW(linked.riskLimits.maxOrderAmount)} · 종목 ${linked.riskLimits.maxPositionWeight}% · 일 ${linked.riskLimits.dailyMaxOrders}건 · 손실 한도 ${linked.riskLimits.maxLossRate}%` },
              { key: '4', label: '백테스트 요약', children: `누적 ${formatChangeRate(sel.backtest.totalReturn)} · MDD ${formatPercent(sel.backtest.mdd)} · 샤프 ${formatRatio(sel.backtest.sharpe)}` },
            ]} />
          </Space>
        )}
      </Modal>
    </div>
  )
}
