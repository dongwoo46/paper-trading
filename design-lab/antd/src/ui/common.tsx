import type { CSSProperties, ReactNode } from 'react'
import { Alert, Badge, Button, Card, Empty, Progress, Skeleton, Space, Tag, Typography } from 'antd'
import { tone, type Tone } from '../shared/format'
import type { Side, TradingMode, OrderStatus, OrderSource, ApprovalStatus, EngineState, ConnStatus, CandidateStatus } from '../shared/data'
import { APPROVAL_LABEL, CONN_LABEL, ENGINE_LABEL, ORDER_SOURCE_LABEL, ORDER_STATUS_LABEL, orderableLabel } from '../shared/format'
import { useApp, useTones } from './ctx'

export function Tx({ v, t, children, strong }: { v?: number; t?: Tone; children: ReactNode; strong?: boolean }) {
  const { color } = useTones()
  const tn = t ?? tone(v ?? 0)
  return <span style={{ color: color[tn], fontWeight: strong ? 600 : undefined }}>{children}</span>
}

export function SideTag({ side }: { side: Side }) {
  const { color } = useTones()
  return <Tag variant="filled" color={color[side === 'BUY' ? 'up' : 'down']} style={{ marginInlineEnd: 0 }}>{side === 'BUY' ? '매수' : '매도'}</Tag>
}

export function ModeTag({ mode }: { mode: TradingMode }) {
  return <Tag color={mode === 'LOCAL' ? 'gold' : 'purple'} style={{ marginInlineEnd: 0 }}>{mode}</Tag>
}

const STATUS_COLOR: Record<OrderStatus, string> = { PENDING: 'processing', PARTIAL: 'warning', FILLED: 'success', CANCELLED: 'default', REJECTED: 'error' }
export function StatusTag({ status }: { status: OrderStatus }) {
  return <Tag color={STATUS_COLOR[status]} style={{ marginInlineEnd: 0 }}>{ORDER_STATUS_LABEL[status]}</Tag>
}

/** 주문 출처: 수동 / 전략 자동 (source 없으면 수동) */
export function SourceTag({ source }: { source?: OrderSource }) {
  const auto = source === 'STRATEGY'
  return <Tag color={auto ? 'geekblue' : 'default'} style={{ marginInlineEnd: 0 }}>{ORDER_SOURCE_LABEL[auto ? 'STRATEGY' : 'MANUAL']}</Tag>
}

const APPROVAL_COLOR: Record<string, string> = { CANDIDATE: 'default', VALIDATING: 'processing', PENDING_APPROVAL: 'warning', OPERATING: 'success', INACTIVE: 'default', REJECTED: 'error' }
export function ApprovalTag({ status }: { status: ApprovalStatus | CandidateStatus }) {
  return <Tag color={APPROVAL_COLOR[status]} style={{ marginInlineEnd: 0 }}>{APPROVAL_LABEL[status]}</Tag>
}
const ENGINE_COLOR: Record<EngineState, string> = { RUNNING: 'success', PAUSED: 'warning', STOPPED: 'default', NOT_DEPLOYED: 'default' }
export function EngineTag({ state }: { state: EngineState }) {
  return <Tag color={ENGINE_COLOR[state]} style={{ marginInlineEnd: 0 }}>{ENGINE_LABEL[state]}</Tag>
}
/** 운영중+실행 중일 때만 «주문 가능». 그 외 «주문 불가» */
export function OrderableTag({ approval, engine }: { approval: string; engine: string }) {
  const label = orderableLabel(approval, engine)
  const ok = label === '주문 가능'
  return <Tag color={ok ? 'success' : 'error'} variant={ok ? 'filled' : 'outlined'} style={{ marginInlineEnd: 0 }}>{label}</Tag>
}
const CONN_BADGE: Record<ConnStatus, 'success' | 'warning' | 'error'> = { CONNECTED: 'success', DEGRADED: 'warning', DISCONNECTED: 'error' }
export function ConnBadge({ status, text }: { status: ConnStatus; text?: boolean }) {
  return <Badge status={CONN_BADGE[status]} text={text === false ? undefined : CONN_LABEL[status]} />
}

/** 전략·AI·사건 화면 상단 고정 안내 줄 */
export function NoticeBar({ text, type = 'info' }: { text: string; type?: 'info' | 'warning' }) {
  return <Alert type={type} showIcon banner title={text} />
}

/** 52주 저가~고가 사이 현재가 위치 */
export function RangeBar({ price, low, high }: { price: number; low: number; high: number }) {
  const p = high === low ? 0 : Math.round(((price - low) / (high - low)) * 100)
  return (
    <div>
      <Progress percent={p} size="small" showInfo={false} />
      <div className="flex justify-between text-xs"><Typography.Text type="secondary">{low.toLocaleString('ko-KR')}</Typography.Text><Typography.Text type="secondary">위치 {p}%</Typography.Text><Typography.Text type="secondary">{high.toLocaleString('ko-KR')}</Typography.Text></div>
    </div>
  )
}

interface RegionProps {
  title: ReactNode
  extra?: ReactNode
  children: ReactNode
  /** 실제 데이터가 비어 있음 */
  empty?: boolean
  emptyText?: string
  emptyAction?: ReactNode
  errorText?: string
  errorType?: 'error' | 'warning'
  retry?: boolean
  rows?: number
  style?: CSSProperties
  bodyStyle?: CSSProperties
  className?: string
}

/** 영역 4상태(로딩/빈/에러/정상). 상태는 헤더의 «상태 보기» 토글(Ctx.demo)로 전환 */
export function Region({ title, extra, children, empty, emptyText = '표시할 데이터가 없습니다', emptyAction, errorText = '데이터를 불러오지 못했습니다', errorType = 'error', retry = true, rows = 4, style, bodyStyle, className }: RegionProps) {
  const { demo, setDemo } = useApp()
  let body: ReactNode
  if (demo === 'loading') body = <Skeleton active paragraph={{ rows }} />
  else if (demo === 'empty' || empty) body = <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText}>{emptyAction}</Empty>
  else if (demo === 'error') {
    body = (
      <Space orientation="vertical" className="w-full" size={8}>
        <Alert type={errorType} showIcon title={errorText} action={retry ? <Button size="small" onClick={() => setDemo('normal')}>다시 시도</Button> : undefined} />
        {children}
      </Space>
    )
  } else body = children
  return (
    <Card size="small" title={title} extra={extra} style={style} styles={{ body: bodyStyle }} className={className}>
      {body}
    </Card>
  )
}

export function Kpi({ title, children, sub, onClick }: { title: ReactNode; children: ReactNode; sub?: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={onClick ? 'cursor-pointer' : undefined}>
      <Typography.Text type="secondary">{title}</Typography.Text>
      <div className="text-xl font-semibold leading-tight">{children}</div>
      {sub && <div className="text-xs"><Typography.Text type="secondary">{sub}</Typography.Text></div>}
    </div>
  )
}
