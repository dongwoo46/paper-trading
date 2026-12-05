import type { ReactNode } from 'react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { ClickableCard } from '@astryxdesign/core/ClickableCard'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Heading } from '@astryxdesign/core/Heading'
import { InfoTip } from '@astryxdesign/core/InfoTip'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { Section } from '@astryxdesign/core/Section'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { Token } from '@astryxdesign/core/Token'
import { APPROVAL_LABEL, CONN_LABEL, ENGINE_LABEL, ORDER_SOURCE_LABEL, orderableLabel, tone, type Tone } from '../shared/format'
import type { ApprovalStatus, ConnStatus, EngineState, OrderSource, OrderStatus, Side, TradingMode, PriceSource } from '../shared/data'
import { useApp, type DemoState } from './app-context'

/** 상승=error 시맨틱(빨강), 하락=info 시맨틱(파랑). 임의 색 없이 Tailwind 브리지(text-error / text-info)만 사용. */
export function toneClass(t: Tone): string {
  return t === 'up' ? 'text-error' : t === 'down' ? 'text-info' : ''
}

export function ToneText({
  value,
  children,
  weight,
  type,
}: {
  value: number
  children: ReactNode
  weight?: 'normal' | 'medium' | 'semibold' | 'bold'
  type?: 'body' | 'large' | 'supporting' | 'display-3'
}) {
  return (
    <Text type={type} weight={weight} color="inherit">
      <span className={`${toneClass(tone(value))} tabular-nums`}>{children}</span>
    </Text>
  )
}

export function Num({ children, weight }: { children: ReactNode; weight?: 'medium' | 'semibold' | 'bold' }) {
  return (
    <Text weight={weight}>
      <span className="tabular-nums">{children}</span>
    </Text>
  )
}

export function SideToken({ side }: { side: Side }) {
  return <Token size="sm" color={side === 'BUY' ? 'red' : 'blue'} label={side === 'BUY' ? '매수' : '매도'} />
}

export function ModeToken({ mode }: { mode: TradingMode }) {
  return <Token size="sm" color={mode === 'LOCAL' ? 'purple' : 'teal'} label={mode} />
}

export function SourceToken({ source }: { source: PriceSource }) {
  return <Token size="sm" color={source === 'KIS_WS' ? 'green' : source === 'KIS_REST' ? 'cyan' : 'gray'} label={source} />
}

const STATUS_DOT: Record<OrderStatus, 'warning' | 'accent' | 'success' | 'neutral' | 'error'> = {
  PENDING: 'warning',
  PARTIAL: 'accent',
  FILLED: 'success',
  CANCELLED: 'neutral',
  REJECTED: 'error',
}
export function StatusLabel({ status }: { status: OrderStatus }) {
  return <StatusDot variant={STATUS_DOT[status]} label={status} />
}

export function OrderSourceToken({ source }: { source?: OrderSource }) {
  const s = source ?? 'MANUAL'
  return <Token size="sm" color={s === 'STRATEGY' ? 'purple' : 'gray'} label={ORDER_SOURCE_LABEL[s]} />
}

const APPROVAL_COLOR: Record<string, 'gray' | 'cyan' | 'yellow' | 'green' | 'pink'> = {
  CANDIDATE: 'gray',
  VALIDATING: 'cyan',
  PENDING_APPROVAL: 'yellow',
  OPERATING: 'green',
  INACTIVE: 'gray',
  REJECTED: 'pink',
}
export function ApprovalToken({ status }: { status: ApprovalStatus | 'REJECTED' }) {
  return <Token size="sm" color={APPROVAL_COLOR[status]} label={APPROVAL_LABEL[status]} />
}
const ENGINE_COLOR: Record<EngineState, 'green' | 'orange' | 'gray' | 'cyan'> = { RUNNING: 'green', PAUSED: 'orange', STOPPED: 'gray', NOT_DEPLOYED: 'cyan' }
export function EngineToken({ engine }: { engine: EngineState }) {
  return <Token size="sm" color={ENGINE_COLOR[engine]} label={ENGINE_LABEL[engine]} />
}
/** 운영중+실행 중일 때만 «주문 가능», 그 외에는 항상 «주문 불가…» */
export function OrderableToken({ approval, engine }: { approval: string; engine: string }) {
  const label = orderableLabel(approval, engine)
  return <Token size="sm" color={label === '주문 가능' ? 'green' : 'orange'} label={label} />
}
const CONN_DOT: Record<ConnStatus, 'success' | 'warning' | 'error'> = { CONNECTED: 'success', DEGRADED: 'warning', DISCONNECTED: 'error' }
export function ConnDot({ status, text }: { status: ConnStatus; text?: string }) {
  return <StatusDot variant={CONN_DOT[status]} label={text ?? CONN_LABEL[status]} />
}

/** AI·승인 원칙 안내 줄(전략 관리·AI 전략 연구·사건 분석 상단 필수 노출) */
export function GuideBanner({ children }: { children: string }) {
  return <Banner status="info" title={children} />
}

/** 영역(Section) 4상태 래퍼. 제목은 유지하고 본문 자리에만 로딩/빈/에러를 보여 준다. */
export function Area({
  title,
  subtitle,
  extra,
  children,
  isEmpty,
  emptyText = '데이터가 없습니다',
  emptyAction,
  rows = 4,
  override,
  padded = true,
  info,
}: {
  title: string
  subtitle?: ReactNode
  extra?: ReactNode
  children: ReactNode
  isEmpty?: boolean
  emptyText?: string
  emptyAction?: { label: string; onClick: () => void }
  rows?: number
  /** 이 영역은 전역 상태 데모를 무시하고 직접 처리(부분 경고용) */
  override?: DemoState
  padded?: boolean
  info?: string
}) {
  const { demo, setDemo } = useApp()
  const state: DemoState = override ?? (isEmpty && demo === 'normal' ? 'empty' : demo)
  return (
    <Section padding={0} variant="section">
      <HStack hAlign="between" vAlign="center" paddingInline={4} paddingBlock={3} gap={3} wrap="wrap">
        <HStack gap={2} vAlign="center">
          <Heading level={4}>{title}</Heading>
          {info && <InfoTip content={info} label={`${title} 설명`} />}
          {subtitle && <Text type="supporting">{subtitle}</Text>}
        </HStack>
        {extra}
      </HStack>
      {state === 'loading' && (
        <VStack gap={2} paddingInline={4} paddingBlockEnd={4}>
          {Array.from({ length: rows }, (_, i) => (
            <Skeleton key={i} height={20} index={i} />
          ))}
        </VStack>
      )}
      {state === 'empty' && (
        <EmptyState
          isCompact
          title={emptyText}
          actions={emptyAction ? <Button size="sm" label={emptyAction.label} onClick={emptyAction.onClick} /> : undefined}
        />
      )}
      {state === 'error' && (
        <VStack gap={3} paddingInline={4} paddingBlockEnd={4}>
          <Banner
            status="error"
            title="데이터를 불러오지 못했습니다"
            description="일시적인 오류입니다. 잠시 후 다시 시도해 주세요."
            endContent={<Button size="sm" label="다시 시도" onClick={() => setDemo('normal')} />}
          />
          {children}
        </VStack>
      )}
      {state === 'normal' && (padded ? <div className="px-4 pb-4">{children}</div> : children)}
    </Section>
  )
}

export function Kpi({
  label,
  value,
  sub,
  subValue,
  info,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  subValue?: number
  info?: string
  onClick?: () => void
}) {
  const body = (
    <VStack gap={1}>
      <HStack gap={1} vAlign="center">
        <Text type="supporting">{label}</Text>
        {info && <InfoTip content={info} label={`${label} 설명`} />}
      </HStack>
      <Text size="xl" weight="semibold">
        <span className="tabular-nums">{value}</span>
      </Text>
      {sub !== undefined &&
        (subValue !== undefined ? (
          <ToneText value={subValue} type="supporting">
            {sub}
          </ToneText>
        ) : (
          <Text type="supporting">
            <span className="tabular-nums">{sub}</span>
          </Text>
        ))}
    </VStack>
  )
  return body
}

export function RangeBar({ value, low, high, label }: { value: number; low: number; high: number; label: string }) {
  const pos = high === low ? 50 : Math.min(100, Math.max(0, ((value - low) / (high - low)) * 100))
  return <ProgressBar label={label} isLabelHidden value={pos} max={100} variant="neutral" />
}

export function KpiCard(props: Parameters<typeof Kpi>[0]) {
  const { onClick, ...rest } = props
  const inner = <Kpi {...rest} />
  return onClick ? (
    <ClickableCard label={props.label} onClick={onClick} padding={3}>
      {inner}
    </ClickableCard>
  ) : (
    <Card padding={3}>{inner}</Card>
  )
}
