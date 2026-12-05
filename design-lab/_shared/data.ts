// devkit:test-exempt 실험용 디자인 비교 목업이라 제품 코드가 아님(사용자 지시 2026-12-05 로 보존만 함)
/**
 * 4개 디자인 시스템 비교용 공통 가상 데이터. (v2: README 기능 반영 — 전략·AI 연구·사건 분석·수집 현황 추가, 거래 일지 제거) 순수 TypeScript, 외부 의존성 없음.
 * - 고정 시드(mulberry32)로 항상 같은 결과를 낸다. 모듈 로드 시 한 번만 계산한다.
 * - 금액은 원화 정수(number)다. 가격 계산은 정수 곱셈/나눗셈 + Math.round/floor만 쓰고 누적 합산도 정수로만 한다.
 * - 비율(%)·지표(샤프 등)는 표시용 파생값이며 소수 둘째 자리로 반올림해 둔다.
 * - 해외 종목(AAPL·NVDA·TSLA)은 1달러 = 1,380원으로 환산한 원화 정수 가격이다.
 * - "현재 시각"은 FIXED_NOW 로 고정한다(장 마감 직후 가정).
 */

export const SHARED_VERSION = 2;

// ───────────────────────── 타입 ─────────────────────────

export type MarketType = 'KOSPI' | 'KOSDAQ' | 'NASDAQ' | 'NYSE';
export type TradingMode = 'LOCAL' | 'KIS_PAPER';
export type AccountType = 'PAPER' | 'VIRTUAL';
export type Side = 'BUY' | 'SELL';
export type OrderType = 'MARKET' | 'LIMIT';
export type OrderCondition = 'DAY' | 'GTC' | 'IOC' | 'FOK';
export type OrderStatus = 'PENDING' | 'PARTIAL' | 'FILLED' | 'CANCELLED' | 'REJECTED';
export type Timeframe = '1m' | '5m' | '1d';
export type PriceSource = 'KIS_WS' | 'KIS_REST' | 'LOCAL';

export interface Stock {
  code: string;
  name: string;
  market: MarketType;
  sector: string;
  currency: 'KRW' | 'USD';
  price: number;
  prevClose: number;
  open: number;
  dayHigh: number;
  dayLow: number;
  change: number;
  /** 퍼센트 단위(1.25 = +1.25%) */
  changeRate: number;
  volume: number;
  /** 거래대금(원) */
  tradeAmount: number;
  high52: number;
  low52: number;
  beta: number;
  tickSize: number;
}

export interface Account {
  id: string;
  name: string;
  mode: TradingMode;
  type: AccountType;
  currency: 'KRW';
  /** 계좌 개설 시 초기 예수금(원) */
  initialCapital: number;
  cash: number;
  /** 미체결 매수 주문 금액을 뺀 가용 예수금 */
  available: number;
  active: boolean;
}

export interface Position {
  accountId: string;
  code: string;
  name: string;
  market: MarketType;
  sector: string;
  qty: number;
  avgPrice: number;
  price: number;
  costBasis: number;
  marketValue: number;
  pnl: number;
  pnlRate: number;
  /** 계좌 총자산 대비 비중(%) */
  weight: number;
  dayPnl: number;
  priceSource: PriceSource;
}

export interface Order {
  id: string;
  accountId: string;
  code: string;
  name: string;
  market: MarketType;
  side: Side;
  type: OrderType;
  condition: OrderCondition;
  qty: number;
  filledQty: number;
  limitPrice: number | null;
  avgFillPrice: number | null;
  fee: number;
  status: OrderStatus;
  rejectReason: string | null;
  createdAt: string;
  /** 주문 출처. 없으면 MANUAL(수동)로 본다. */
  source?: OrderSource;
  strategyId?: string;
  strategyName?: string;
}

export interface Execution {
  id: string;
  orderId: string;
  accountId: string;
  code: string;
  name: string;
  market: MarketType;
  side: Side;
  qty: number;
  price: number;
  amount: number;
  fee: number;
  /** 매도 시 거래세 */
  tax: number;
  /** 매수: -(금액+수수료), 매도: +(금액-수수료-세금) */
  netAmount: number;
  executedAt: string;
  source?: OrderSource;
  strategyId?: string;
  strategyName?: string;
}

export interface BookLevel {
  price: number;
  qty: number;
}
export interface OrderBook {
  code: string;
  /** asks[0]이 최우선 매도호가(가장 낮은 매도가). 표시는 위에서 아래로 asks 역순 → bids 순 */
  asks: BookLevel[];
  bids: BookLevel[];
  totalAskQty: number;
  totalBidQty: number;
  spread: number;
}
export interface Tick {
  time: string;
  price: number;
  qty: number;
  side: Side;
}

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface EquityPoint {
  date: string;
  equity: number;
  /** 전일 대비 손익(원) */
  dayPnl: number;
  /** 90일 전(첫날) 대비 누적 수익률(%) */
  cumReturn: number;
  /** 같은 기준의 KOSPI 누적 수익률(%) */
  kospiCumReturn: number;
}

export interface SectorWeight {
  sector: string;
  value: number;
  weight: number;
}
export interface Contribution {
  code: string;
  name: string;
  pnl: number;
  /** 총 손익 대비 기여 비중(%) */
  share: number;
  /** 투입원가 대비 수익률(%) */
  pnlRate: number;
}
export interface PeriodReturn {
  label: string;
  portfolio: number;
  kospi: number;
}
export interface PortfolioAnalysis {
  accountId: string;
  totalEquity: number;
  investedValue: number;
  cash: number;
  totalPnl: number;
  totalPnlRate: number;
  sectors: SectorWeight[];
  contributions: Contribution[];
  risk: { beta: number; var95OneDay: number; var95Rate: number; top1Weight: number; top3Weight: number; volatilityAnnual: number; maxDrawdown: number };
  periodReturns: PeriodReturn[];
}

export interface DrawdownPoint {
  date: string;
  drawdown: number;
}
export interface CurvePoint {
  date: string;
  strategy: number;
  benchmark: number;
}
export interface HeatmapRow {
  year: number;
  /** 1~12월 수익률(%), 데이터 없는 달은 null */
  months: (number | null)[];
  total: number;
}
export interface BacktestTrade {
  id: number;
  code: string;
  name: string;
  entryDate: string;
  exitDate: string;
  holdDays: number;
  pnlRate: number;
}
export interface FactorExposure {
  factor: string;
  exposure: number;
  tStat: number;
  /** 수익 기여(%p) */
  contribution: number;
}
export interface BacktestParam {
  name: string;
  value: string;
  range: string;
  description: string;
}
export interface BacktestReport {
  summary: {
    name: string;
    universe: string;
    period: { from: string; to: string };
    initialCapital: number;
    finalCapital: number;
    benchmark: string;
    rebalance: string;
    feeModel: string;
  };
  curve: CurvePoint[];
  drawdown: DrawdownPoint[];
  heatmap: HeatmapRow[];
  returns: { total: number; cagr: number; benchmarkTotal: number; excess: number; alpha: number; beta: number };
  tradeStats: {
    count: number;
    winRate: number;
    profitFactor: number;
    payoffRatio: number;
    avgWin: number;
    avgLoss: number;
    avgHoldDays: number;
    maxWin: number;
    maxLoss: number;
    maxConsecutiveLosses: number;
  };
  riskMetrics: { sharpe: number; sortino: number; calmar: number; mdd: number; volatility: number; downsideDeviation: number; var95: number };
  factors: FactorExposure[];
  params: BacktestParam[];
  trades: BacktestTrade[];
}

export interface MarketIndex {
  name: string;
  value: number;
  change: number;
  changeRate: number;
}
export interface Notification {
  id: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  title: string;
  message: string;
  at: string;
  read: boolean;
}
export interface NavGroup {
  group: '개요' | '트레이딩' | '전략' | '분석';
  items: { key: string; label: string }[];
}

export interface OrderEstimate {
  amount: number;
  fee: number;
  tax: number;
  /** 매수: 금액+수수료, 매도: 금액-수수료-세금 */
  total: number;
  maxBuyQty: number;
  warnings: string[];
}

// ───────────────────────── 결정적 난수/유틸 ─────────────────────────

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const pad2 = (n: number): string => String(n).padStart(2, '0');
const round2 = (n: number): number => Math.round(n * 100) / 100;
/** 정수 비율(%) = a/b*100 을 소수 둘째 자리까지 */
const pct = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a * 10000) / b) / 100);

export const FIXED_NOW = '2026-11-13T15:30:04';
const TODAY = '2026-11-13';
export const USD_KRW = 1380;
export const FEE_RATE_PER_100K = 15; // 0.015%
export const SELL_TAX_RATE_PER_10K = 18; // 0.18%

/** KRX 호가단위(해외 종목도 같은 규칙으로 단순화) */
export function tickSizeOf(price: number): number {
  if (price < 2000) return 1;
  if (price < 5000) return 5;
  if (price < 20000) return 10;
  if (price < 50000) return 50;
  if (price < 200000) return 100;
  if (price < 500000) return 500;
  return 1000;
}
const snapTick = (p: number): number => {
  const t = tickSizeOf(Math.max(1, p));
  return Math.max(t, Math.round(p / t) * t);
};

function bizDays(end: string, n: number): string[] {
  const [y, m, d] = end.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const out: string[] = [];
  while (out.length < n) {
    const w = dt.getUTCDay();
    if (w !== 0 && w !== 6) out.push(`${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`);
    dt.setUTCDate(dt.getUTCDate() - 1);
  }
  return out.reverse();
}
function sessionTimes(date: string, fromMin: number, toMin: number, step: number): string[] {
  const out: string[] = [];
  for (let t = fromMin; t <= toMin; t += step) out.push(`${date}T${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`);
  return out;
}

// ───────────────────────── 종목/캔들 ─────────────────────────

interface StockBase {
  code: string;
  name: string;
  market: MarketType;
  sector: string;
  currency: 'KRW' | 'USD';
  price: number;
  prevClose: number;
  beta: number;
  avgVolume: number;
}
const STOCK_BASES: StockBase[] = [
  { code: '005930', name: '삼성전자', market: 'KOSPI', sector: '반도체', currency: 'KRW', price: 71200, prevClose: 70500, beta: 1.05, avgVolume: 12_000_000 },
  { code: '000660', name: 'SK하이닉스', market: 'KOSPI', sector: '반도체', currency: 'KRW', price: 198500, prevClose: 201500, beta: 1.32, avgVolume: 3_100_000 },
  { code: '035420', name: 'NAVER', market: 'KOSPI', sector: 'IT서비스', currency: 'KRW', price: 212000, prevClose: 210500, beta: 0.98, avgVolume: 820_000 },
  { code: '035720', name: '카카오', market: 'KOSPI', sector: 'IT서비스', currency: 'KRW', price: 41850, prevClose: 42300, beta: 1.12, avgVolume: 2_400_000 },
  { code: '373220', name: 'LG에너지솔루션', market: 'KOSPI', sector: '2차전지', currency: 'KRW', price: 385500, prevClose: 380000, beta: 1.21, avgVolume: 310_000 },
  { code: '005380', name: '현대차', market: 'KOSPI', sector: '자동차', currency: 'KRW', price: 243000, prevClose: 243000, beta: 0.89, avgVolume: 640_000 },
  { code: '068270', name: '셀트리온', market: 'KOSPI', sector: '바이오', currency: 'KRW', price: 178200, prevClose: 176000, beta: 0.76, avgVolume: 710_000 },
  { code: '005490', name: 'POSCO홀딩스', market: 'KOSPI', sector: '철강', currency: 'KRW', price: 362000, prevClose: 368000, beta: 0.94, avgVolume: 280_000 },
  { code: '105560', name: 'KB금융', market: 'KOSPI', sector: '금융', currency: 'KRW', price: 98700, prevClose: 98200, beta: 0.82, avgVolume: 950_000 },
  { code: '247540', name: '에코프로비엠', market: 'KOSDAQ', sector: '2차전지', currency: 'KRW', price: 182300, prevClose: 186500, beta: 1.45, avgVolume: 520_000 },
  { code: 'AAPL', name: 'Apple', market: 'NASDAQ', sector: 'IT하드웨어', currency: 'USD', price: 317400, prevClose: 315000, beta: 1.18, avgVolume: 480_000 },
  { code: 'NVDA', name: 'NVIDIA', market: 'NASDAQ', sector: '반도체', currency: 'USD', price: 248400, prevClose: 241000, beta: 1.72, avgVolume: 900_000 },
  { code: 'TSLA', name: 'Tesla', market: 'NASDAQ', sector: '자동차', currency: 'USD', price: 441600, prevClose: 452000, beta: 1.95, avgVolume: 750_000 },
];

function genCandles(seed: number, times: string[], lastClose: number, prevClose: number | null, stepBp: number, volBase: number): Candle[] {
  const rnd = mulberry32(seed);
  const n = times.length;
  const closes: number[] = new Array<number>(n).fill(0);
  closes[n - 1] = lastClose;
  let idx = n - 2;
  if (prevClose !== null && idx >= 0) {
    closes[idx] = prevClose;
    idx -= 1;
  }
  for (let i = idx; i >= 0; i -= 1) {
    const r = Math.round((rnd() + rnd() + rnd() - 1.5) * 2 * stepBp);
    closes[i] = snapTick(Math.round((closes[i + 1] * 10000) / (10000 + r)));
  }
  const out: Candle[] = [];
  for (let i = 0; i < n; i += 1) {
    const close = closes[i];
    const open = i > 0 ? closes[i - 1] : snapTick(Math.round((close * (10000 - Math.round((rnd() - 0.5) * stepBp))) / 10000));
    const hiWick = Math.round((close * Math.round(rnd() * stepBp * 0.6)) / 10000);
    const loWick = Math.round((close * Math.round(rnd() * stepBp * 0.6)) / 10000);
    const high = Math.max(snapTick(Math.max(open, close) + hiWick), open, close);
    const low = Math.min(snapTick(Math.min(open, close) - loWick), open, close);
    const volume = Math.round((volBase * (400 + Math.floor(rnd() * 1200))) / 1000);
    out.push({ time: times[i], open, high, low, close, volume });
  }
  return out;
}

export const DAILY_DATES: string[] = bizDays(TODAY, 120);
const candleCache = new Map<string, Candle[]>();

export function getCandles(code: string, tf: Timeframe): Candle[] {
  const key = `${code}|${tf}`;
  const hit = candleCache.get(key);
  if (hit) return hit;
  const base = STOCK_BASES.find((s) => s.code === code);
  if (!base) return [];
  const seed = hashSeed(key);
  let result: Candle[];
  if (tf === '1d') {
    result = genCandles(seed, DAILY_DATES, base.price, base.prevClose, 160, base.avgVolume);
  } else if (tf === '5m') {
    const [d1, d2] = [DAILY_DATES[118], DAILY_DATES[119]];
    const times = [...sessionTimes(d1, 540, 925, 5), ...sessionTimes(d2, 540, 925, 5)];
    result = genCandles(seed, times, base.price, null, 22, Math.round(base.avgVolume / 78));
  } else {
    const times = sessionTimes(DAILY_DATES[119], 811, 930, 1);
    result = genCandles(seed, times, base.price, null, 8, Math.round(base.avgVolume / 390));
  }
  candleCache.set(key, result);
  return result;
}

export const STOCKS: Stock[] = STOCK_BASES.map((b) => {
  const daily = getCandles(b.code, '1d');
  const last = daily[daily.length - 1];
  const maxHigh = daily.reduce((m, c) => Math.max(m, c.high), 0);
  const minLow = daily.reduce((m, c) => Math.min(m, c.low), Number.MAX_SAFE_INTEGER);
  const change = b.price - b.prevClose;
  return {
    code: b.code,
    name: b.name,
    market: b.market,
    sector: b.sector,
    currency: b.currency,
    price: b.price,
    prevClose: b.prevClose,
    open: last.open,
    dayHigh: last.high,
    dayLow: last.low,
    change,
    changeRate: pct(change, b.prevClose),
    volume: last.volume,
    tradeAmount: last.volume * b.price,
    high52: Math.max(maxHigh, Math.round((b.price * 118) / 100)),
    low52: Math.min(minLow, Math.round((b.price * 72) / 100)),
    beta: b.beta,
    tickSize: tickSizeOf(b.price),
  };
});

export function getStock(code: string): Stock {
  const s = STOCKS.find((x) => x.code === code);
  if (!s) throw new Error(`unknown stock ${code}`);
  return s;
}

export function getOrderBook(code: string): OrderBook {
  const s = getStock(code);
  const rnd = mulberry32(hashSeed(`book|${code}`));
  const tick = s.tickSize;
  const scale = Math.max(5, Math.round(s.volume / 40000));
  const asks: BookLevel[] = [];
  const bids: BookLevel[] = [];
  for (let i = 0; i < 10; i += 1) {
    asks.push({ price: s.price + tick * (i + 1), qty: Math.round((rnd() * 900 + 100) * scale) / 1 });
    bids.push({ price: s.price - tick * i, qty: Math.round((rnd() * 900 + 100) * scale) / 1 });
  }
  const totalAskQty = asks.reduce((a, l) => a + l.qty, 0);
  const totalBidQty = bids.reduce((a, l) => a + l.qty, 0);
  return { code, asks, bids, totalAskQty, totalBidQty, spread: asks[0].price - bids[0].price };
}

export function getRecentTicks(code: string, count: number = 30): Tick[] {
  const s = getStock(code);
  const rnd = mulberry32(hashSeed(`tick|${code}`));
  const out: Tick[] = [];
  let secs = 15 * 3600 + 29 * 60 + 58;
  for (let i = 0; i < count; i += 1) {
    const side: Side = rnd() < 0.5 ? 'BUY' : 'SELL';
    const price = s.price + (side === 'BUY' ? 1 : 0) * s.tickSize * (rnd() < 0.3 ? 1 : 0) - (side === 'SELL' ? s.tickSize * (rnd() < 0.3 ? 1 : 0) : 0);
    out.push({
      time: `${pad2(Math.floor(secs / 3600))}:${pad2(Math.floor((secs % 3600) / 60))}:${pad2(secs % 60)}`,
      price,
      qty: 1 + Math.floor(rnd() * Math.max(5, s.volume / 60000)),
      side,
    });
    secs -= 1 + Math.floor(rnd() * 9);
  }
  return out;
}

// ───────────────────────── 전략 (README: 전략 family/버전/부모 버전, 생성 주체, 승인 상태) ─────────────────────────

export type OrderSource = 'MANUAL' | 'STRATEGY';
/** 후보 → 검증중 → 승인대기 → 운영중 → 비활성. 운영중만 주문 가능. */
export type ApprovalStatus = 'CANDIDATE' | 'VALIDATING' | 'PENDING_APPROVAL' | 'OPERATING' | 'INACTIVE';
export type StrategyKind = 'PRICE_BREAKOUT_BUY' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'LOSS_RATE_SELL' | 'MA_CROSS';
export type StrategyCreator = 'LLM' | 'USER';
export type EngineState = 'RUNNING' | 'PAUSED' | 'STOPPED' | 'NOT_DEPLOYED';

export interface RiskLimits {
  /** 주문 1건 최대 금액(원) */
  maxOrderAmount: number;
  /** 종목 최대 비중(%) */
  maxPositionWeight: number;
  dailyMaxOrders: number;
  /** 같은 종목·방향 signal 중복 차단 구간(초) */
  duplicateWindowSec: number;
  /** 전략 손실 한도(%, 도달 시 엔진 정지) */
  maxLossRate: number;
}
export interface DslRule {
  rule: string;
  params: Record<string, number | string>;
}
export interface StrategyDsl {
  schema: string;
  universe: string[];
  entry: DslRule | null;
  exit: DslRule[];
  positionSize: { mode: 'FIXED_AMOUNT' | 'PERCENT_EQUITY'; value: number };
  holdingPeriod: { maxDays: number };
  riskLimits: RiskLimits;
}
export interface Strategy {
  id: string;
  family: string;
  familyName: string;
  name: string;
  version: number;
  parentId: string | null;
  parentVersion: number | null;
  kind: StrategyKind;
  creator: StrategyCreator;
  approval: ApprovalStatus;
  engine: EngineState;
  /** approval === OPERATING 이고 engine === RUNNING 일 때만 true. 그 외는 «주문 불가». */
  orderAllowed: boolean;
  accountId: string | null;
  universe: string[];
  createdAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
  changeReason: string;
  riskLimits: RiskLimits;
  dsl: StrategyDsl;
  lastSignalAt: string | null;
  signals24h: number;
}

type StrategySeed = [string, string, string, number, string | null, StrategyKind, StrategyCreator, ApprovalStatus, EngineState, string | null, string[], string, string, string, string | null, Record<string, number>];
const STRATEGY_SEEDS: StrategySeed[] = [
  ['STR-001', 'F-BRK', '가격 돌파 매수', 1, null, 'PRICE_BREAKOUT_BUY', 'USER', 'OPERATING', 'RUNNING', 'ACC-LOCAL', ['005930', '000660', '035420'], '20일 고가 돌파 매수 v1', '최초 등록', '2026-08-20', '2026-08-24', { lookbackDays: 20, bufferBp: 50 }],
  ['STR-002', 'F-BRK', '가격 돌파 매수', 2, 'STR-001', 'PRICE_BREAKOUT_BUY', 'LLM', 'PENDING_APPROVAL', 'NOT_DEPLOYED', null, ['005930', '000660', '035420'], '20일 고가 돌파 + 거래량 필터 v2', '가짜 돌파 감소를 위해 거래량 1.5배 필터 추가', '2026-11-10', null, { lookbackDays: 20, bufferBp: 50, volumeMultiple: 1.5 }],
  ['STR-003', 'F-BRK', '가격 돌파 매수', 3, 'STR-002', 'PRICE_BREAKOUT_BUY', 'LLM', 'CANDIDATE', 'NOT_DEPLOYED', null, ['005930', '000660', '035420', '373220'], '20일 고가 돌파 + 변동성 필터 v3', '변동성 확대 구간 진입 제외 규칙 후보', '2026-11-12', null, { lookbackDays: 20, bufferBp: 50, volumeMultiple: 1.5, maxAtrPct: 4 }],
  ['STR-004', 'F-SL', '손절', 1, null, 'STOP_LOSS', 'USER', 'OPERATING', 'PAUSED', 'ACC-LOCAL', ['005930', '035420', '005380'], '평단 대비 -4% 손절 v1', '최초 등록', '2026-08-20', '2026-08-24', { stopLossPct: -4 }],
  ['STR-005', 'F-SL', '손절', 2, 'STR-004', 'STOP_LOSS', 'LLM', 'VALIDATING', 'NOT_DEPLOYED', null, ['005930', '035420', '005380'], 'ATR 기반 가변 손절 v2', '변동성에 따라 손절폭을 조정하도록 개선', '2026-11-09', null, { atrMultiple: 2, minPct: -3, maxPct: -7 }],
  ['STR-006', 'F-TP', '익절', 1, null, 'TAKE_PROFIT', 'USER', 'OPERATING', 'RUNNING', 'ACC-KIS', ['068270', '035720', '105560'], '수익률 +5% 익절 v1', '최초 등록', '2026-08-28', '2026-08-31', { takeProfitPct: 5 }],
  ['STR-007', 'F-TP', '익절', 2, 'STR-006', 'TAKE_PROFIT', 'LLM', 'CANDIDATE', 'NOT_DEPLOYED', null, ['068270', '035720', '105560'], '분할 익절(+4%/+8%) v2', '한 번에 청산하지 않고 두 단계로 분할', '2026-11-11', null, { firstPct: 4, secondPct: 8 }],
  ['STR-008', 'F-LR', '손실률 매도', 1, null, 'LOSS_RATE_SELL', 'USER', 'INACTIVE', 'STOPPED', 'ACC-KIS', ['247540', 'TSLA'], '손실률 -3% 매도 v1', '최초 등록', '2026-09-02', '2026-09-03', { lossRatePct: -3 }],
  ['STR-009', 'F-MA', '이동평균 교차', 1, null, 'MA_CROSS', 'USER', 'INACTIVE', 'STOPPED', 'ACC-KIS', ['000660', '373220', 'AAPL'], '5/20 이평 교차 v1', '최초 등록', '2026-09-10', '2026-09-11', { fast: 5, slow: 20 }],
  ['STR-010', 'F-MA', '이동평균 교차', 2, 'STR-009', 'MA_CROSS', 'LLM', 'OPERATING', 'RUNNING', 'ACC-KIS', ['000660', '373220', 'AAPL'], '5/20 이평 교차 + 추세 필터 v2', '횡보장 잦은 교차 손실을 줄이기 위해 60일선 추세 필터 추가', '2026-10-05', '2026-10-08', { fast: 5, slow: 20, trendFilter: 60 }],
  ['STR-011', 'F-MA', '이동평균 교차', 3, 'STR-010', 'MA_CROSS', 'LLM', 'PENDING_APPROVAL', 'NOT_DEPLOYED', null, ['000660', '373220', 'AAPL', 'NVDA'], '10/30 이평 교차 + 손절 결합 v3', '신호 빈도를 줄이고 손절 규칙을 결합', '2026-11-12', null, { fast: 10, slow: 30, trendFilter: 60 }],
  ['STR-012', 'F-MOM', '모멘텀 돌파(신규)', 1, null, 'PRICE_BREAKOUT_BUY', 'LLM', 'VALIDATING', 'NOT_DEPLOYED', null, ['NVDA', 'AAPL', 'TSLA'], '해외 대형주 모멘텀 돌파 v1', '금리 인하 기대 국면 신규 아이디어', '2026-11-12', null, { lookbackDays: 60, bufferBp: 30 }],
];

function ruleOf(kind: StrategyKind, p: Record<string, number>): { entry: DslRule | null; exit: DslRule[] } {
  const stop: DslRule = { rule: 'STOP_LOSS', params: { pct: -4 } };
  switch (kind) {
    case 'PRICE_BREAKOUT_BUY':
      return { entry: { rule: 'PRICE_BREAKOUT', params: { ref: `HIGH_${p.lookbackDays}D`, bufferBp: p.bufferBp, ...(p.volumeMultiple ? { volumeMultiple: p.volumeMultiple } : {}) } }, exit: [stop, { rule: 'TAKE_PROFIT', params: { pct: 5 } }] };
    case 'STOP_LOSS':
      return { entry: null, exit: [{ rule: 'STOP_LOSS', params: p.stopLossPct !== undefined ? { pct: p.stopLossPct } : { atrMultiple: p.atrMultiple, minPct: p.minPct, maxPct: p.maxPct } }] };
    case 'TAKE_PROFIT':
      return { entry: null, exit: [{ rule: 'TAKE_PROFIT', params: p.takeProfitPct !== undefined ? { pct: p.takeProfitPct } : { firstPct: p.firstPct, secondPct: p.secondPct } }] };
    case 'LOSS_RATE_SELL':
      return { entry: null, exit: [{ rule: 'LOSS_RATE_SELL', params: { pct: p.lossRatePct } }] };
    default:
      return { entry: { rule: 'MA_CROSS_UP', params: { fast: p.fast, slow: p.slow, ...(p.trendFilter ? { trendFilter: p.trendFilter } : {}) } }, exit: [{ rule: 'MA_CROSS_DOWN', params: { fast: p.fast, slow: p.slow } }] };
  }
}

export const STRATEGIES: Strategy[] = STRATEGY_SEEDS.map(([id, family, familyName, version, parentId, kind, creator, approval, engine, accountId, universe, name, changeReason, createdAt, approvedAt, params], i) => {
  const risk: RiskLimits = { maxOrderAmount: 5_000_000 + (i % 3) * 2_500_000, maxPositionWeight: 15 + (i % 2) * 5, dailyMaxOrders: 5 + (i % 4) * 2, duplicateWindowSec: 300, maxLossRate: -10 };
  const rules = ruleOf(kind, params);
  const parent = STRATEGY_SEEDS.find((s) => s[0] === parentId);
  return {
    id, family, familyName, name, version, parentId, parentVersion: parent ? parent[3] : null, kind, creator, approval, engine,
    orderAllowed: approval === 'OPERATING' && engine === 'RUNNING', accountId, universe, createdAt, approvedAt,
    approvedBy: approvedAt ? '사용자(본인)' : null, changeReason, riskLimits: risk,
    dsl: { schema: 'strategy-dsl/1', universe, entry: rules.entry, exit: rules.exit, positionSize: { mode: 'FIXED_AMOUNT', value: risk.maxOrderAmount }, holdingPeriod: { maxDays: 20 }, riskLimits: risk },
    lastSignalAt: null, signals24h: 0,
  };
});
export function getStrategy(id: string): Strategy {
  const s = STRATEGIES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown strategy ${id}`);
  return s;
}
/** 화면 표시용 DSL(JSON) 문자열 */
export function strategyDslJson(s: Strategy): string {
  return JSON.stringify(s.dsl, null, 2);
}
const OPERATING_STRATEGIES: Strategy[] = STRATEGIES.filter((s) => s.approval === 'OPERATING');
function kindSide(kind: StrategyKind): Side | null {
  if (kind === 'PRICE_BREAKOUT_BUY') return 'BUY';
  if (kind === 'MA_CROSS') return null;
  return 'SELL';
}

// ───────────────────────── 계좌/주문/체결 ─────────────────────────

const rawOrders: Order[] = [];
interface ExecRaw {
  order: Order;
  qty: number;
  price: number;
  executedAt: string;
}
const rawExecs: ExecRaw[] = [];

export function calcFee(amount: number): number {
  return Math.floor((amount * FEE_RATE_PER_100K) / 100000);
}
export function calcTax(amount: number, side: Side): number {
  return side === 'SELL' ? Math.floor((amount * SELL_TAX_RATE_PER_10K) / 10000) : 0;
}

(function buildHistory() {
  const rnd = mulberry32(20261113);
  for (let i = 0; i < 66; i += 1) {
    let stock = STOCKS[Math.floor(rnd() * STOCKS.length)];
    let side: Side = rnd() < 0.55 ? 'BUY' : 'SELL';
    const type: OrderType = rnd() < 0.7 ? 'LIMIT' : 'MARKET';
    const conds: OrderCondition[] = ['DAY', 'DAY', 'DAY', 'GTC', 'IOC'];
    const condition = conds[Math.floor(rnd() * conds.length)];
    const budget = 1_500_000 + Math.floor(rnd() * 5_500_000);
    // 홀수 번째는 운영 중 전략이 만든 자동 주문: 전략 유니버스 종목·방향·계좌를 따른다
    const strat = i % 2 === 1 ? OPERATING_STRATEGIES[Math.floor(i / 2) % OPERATING_STRATEGIES.length] : null;
    if (strat) {
      stock = getStock(strat.universe[i % strat.universe.length]);
      side = kindSide(strat.kind) ?? (i % 4 === 1 ? 'BUY' : 'SELL');
    }
    const accountId = strat?.accountId ?? (i % 2 === 0 ? 'ACC-LOCAL' : 'ACC-KIS');
    const dayIdx = 56 + Math.floor((i * 62) / 66);
    const candle = getCandles(stock.code, '1d')[dayIdx];
    const qty = Math.max(1, Math.floor(budget / stock.price));
    const price = snapTick(candle.low + Math.round((candle.high - candle.low) * rnd()));
    const mins = 540 + Math.floor(rnd() * 380);
    const at = `${candle.time}T${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}:${pad2(Math.floor(rnd() * 60))}`;
    const order: Order = {
      id: '', accountId, code: stock.code, name: stock.name, market: stock.market,
      side, type, condition, qty, filledQty: qty, limitPrice: type === 'LIMIT' ? price : null, avgFillPrice: null,
      fee: 0, status: 'FILLED', rejectReason: null, createdAt: at,
      source: strat ? 'STRATEGY' : 'MANUAL', ...(strat ? { strategyId: strat.id, strategyName: strat.name } : {}),
    };
    rawOrders.push(order);
    if (i % 11 === 0 && qty >= 2) {
      const q1 = Math.floor(qty / 2);
      rawExecs.push({ order, qty: q1, price, executedAt: at });
      rawExecs.push({ order, qty: qty - q1, price: price + stock.tickSize, executedAt: at.slice(0, 17) + pad2(Math.min(59, Number(at.slice(17)) + 2)) });
    } else {
      rawExecs.push({ order, qty, price, executedAt: at });
    }
  }
  // 최근(오늘·어제) 주문: 미체결/부분체결/취소/거부
  type Extra = [string, Side, OrderType, OrderCondition, number, number, OrderStatus, number, string | null, string, string];
  const extras: Extra[] = [
    ['005930', 'BUY', 'LIMIT', 'DAY', 100, -3, 'PENDING', 0, null, '2026-11-13T09:12:41', 'ACC-LOCAL'],
    ['000660', 'SELL', 'LIMIT', 'GTC', 10, 4, 'PENDING', 0, null, '2026-11-13T09:31:05', 'ACC-LOCAL'],
    ['NVDA', 'BUY', 'LIMIT', 'DAY', 8, -2, 'PARTIAL', 3, null, '2026-11-13T10:02:19', 'ACC-LOCAL'],
    ['035420', 'BUY', 'LIMIT', 'GTC', 12, -5, 'PENDING', 0, null, '2026-11-12T14:20:50', 'ACC-LOCAL'],
    ['068270', 'SELL', 'LIMIT', 'DAY', 20, 3, 'PARTIAL', 8, null, '2026-11-13T10:44:02', 'ACC-KIS'],
    ['035720', 'BUY', 'LIMIT', 'DAY', 50, -4, 'PENDING', 0, null, '2026-11-13T11:05:33', 'ACC-KIS'],
    ['105560', 'SELL', 'LIMIT', 'DAY', 15, 5, 'PENDING', 0, null, '2026-11-13T13:18:27', 'ACC-KIS'],
    ['005380', 'BUY', 'LIMIT', 'DAY', 5, -6, 'CANCELLED', 0, null, '2026-11-12T10:10:10', 'ACC-LOCAL'],
    ['TSLA', 'BUY', 'LIMIT', 'IOC', 4, -8, 'CANCELLED', 0, null, '2026-11-12T22:35:12', 'ACC-KIS'],
    ['247540', 'SELL', 'LIMIT', 'FOK', 30, 2, 'CANCELLED', 0, null, '2026-11-11T09:41:00', 'ACC-KIS'],
    ['005490', 'BUY', 'LIMIT', 'DAY', 2000, 0, 'REJECTED', 0, '주문가능금액 부족', '2026-11-13T09:05:12', 'ACC-KIS'],
    ['373220', 'BUY', 'LIMIT', 'DAY', 3, 0, 'REJECTED', 0, '호가 단위 오류', '2026-11-12T09:44:30', 'ACC-LOCAL'],
    ['AAPL', 'SELL', 'MARKET', 'DAY', 50, 0, 'REJECTED', 0, '주문가능수량 초과', '2026-11-11T15:01:09', 'ACC-KIS'],
  ];
  extras.forEach(([code, side, type, condition, qty, ticks, status, filled, reason, at, accountId], xi) => {
    const strat = xi % 3 === 1 ? OPERATING_STRATEGIES.find((x) => x.accountId === accountId && x.universe.includes(code) && (kindSide(x.kind) ?? side) === side) : undefined;
    const s = getStock(code);
    const limit = type === 'LIMIT' ? snapTick(s.price + ticks * s.tickSize) : null;
    const order: Order = {
      id: '', accountId, code, name: s.name, market: s.market, side, type, condition, qty, filledQty: filled,
      limitPrice: limit, avgFillPrice: null, fee: 0, status, rejectReason: reason, createdAt: at,
      source: strat ? 'STRATEGY' : 'MANUAL', ...(strat ? { strategyId: strat.id, strategyName: strat.name } : {}),
    };
    rawOrders.push(order);
    if (filled > 0 && limit !== null) rawExecs.push({ order, qty: filled, price: limit, executedAt: at.slice(0, 17) + pad2(Math.min(59, Number(at.slice(17)) + 7)) });
  });
})();

rawOrders.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
rawOrders.forEach((o, i) => {
  o.id = `ORD-${String(i + 1).padStart(5, '0')}`;
});
rawExecs.sort((a, b) => (a.executedAt < b.executedAt ? -1 : a.executedAt > b.executedAt ? 1 : 0));

export const EXECUTIONS: Execution[] = rawExecs.map((r, i) => {
  const amount = r.qty * r.price;
  const fee = calcFee(amount);
  const tax = calcTax(amount, r.order.side);
  return {
    id: `EXE-${String(i + 1).padStart(5, '0')}`,
    orderId: r.order.id,
    accountId: r.order.accountId,
    code: r.order.code,
    name: r.order.name,
    market: r.order.market,
    side: r.order.side,
    qty: r.qty,
    price: r.price,
    amount,
    fee,
    tax,
    netAmount: r.order.side === 'BUY' ? -(amount + fee) : amount - fee - tax,
    executedAt: r.executedAt.slice(0, 19),
    source: r.order.source,
    ...(r.order.strategyId ? { strategyId: r.order.strategyId, strategyName: r.order.strategyName } : {}),
  };
});

export const ORDERS: Order[] = rawOrders.map((o) => {
  const fills = EXECUTIONS.filter((e) => e.orderId === o.id);
  const filledAmount = fills.reduce((a, e) => a + e.amount, 0);
  const filledQty = fills.reduce((a, e) => a + e.qty, 0);
  return {
    ...o,
    filledQty,
    avgFillPrice: filledQty > 0 ? Math.round(filledAmount / filledQty) : null,
    fee: fills.reduce((a, e) => a + e.fee, 0),
  };
});

const CASH: Record<string, number> = { 'ACC-LOCAL': 38_420_000, 'ACC-KIS': 21_150_500 };
function pendingBuyAmount(accountId: string): number {
  return ORDERS.filter((o) => o.accountId === accountId && o.side === 'BUY' && (o.status === 'PENDING' || o.status === 'PARTIAL') && o.limitPrice !== null)
    .reduce((a, o) => a + (o.qty - o.filledQty) * (o.limitPrice ?? 0), 0);
}
export const ACCOUNTS: Account[] = [
  { id: 'ACC-LOCAL', name: '로컬 모의계좌', mode: 'LOCAL', type: 'VIRTUAL', currency: 'KRW', initialCapital: 62_500_000, cash: CASH['ACC-LOCAL'], available: CASH['ACC-LOCAL'] - pendingBuyAmount('ACC-LOCAL'), active: true },
  { id: 'ACC-KIS', name: 'KIS 모의투자 계좌', mode: 'KIS_PAPER', type: 'PAPER', currency: 'KRW', initialCapital: 43_500_000, cash: CASH['ACC-KIS'], available: CASH['ACC-KIS'] - pendingBuyAmount('ACC-KIS'), active: true },
];

const HOLDINGS: Record<string, [string, number, number][]> = {
  'ACC-LOCAL': [['005930', 120, 96], ['000660', 25, 88], ['035420', 18, 104], ['373220', 6, 97], ['005380', 14, 92], ['NVDA', 15, 83]],
  'ACC-KIS': [['005490', 8, 101], ['068270', 30, 94], ['035720', 70, 112], ['105560', 40, 91], ['AAPL', 12, 99], ['TSLA', 6, 105], ['247540', 10, 108]],
};
function totalEquityOf(accountId: string): number {
  const inv = HOLDINGS[accountId].reduce((a, [code, qty]) => a + qty * getStock(code).price, 0);
  return inv + CASH[accountId];
}
export const POSITIONS: Position[] = ACCOUNTS.flatMap((acc) => {
  const eq = totalEquityOf(acc.id);
  return HOLDINGS[acc.id].map(([code, qty, factor]): Position => {
    const s = getStock(code);
    const avgPrice = Math.round((s.price * factor) / 100);
    const costBasis = qty * avgPrice;
    const marketValue = qty * s.price;
    return {
      accountId: acc.id, code, name: s.name, market: s.market, sector: s.sector, qty, avgPrice, price: s.price,
      costBasis, marketValue, pnl: marketValue - costBasis, pnlRate: pct(marketValue - costBasis, costBasis),
      weight: pct(marketValue, eq), dayPnl: qty * s.change, priceSource: acc.mode === 'KIS_PAPER' ? 'KIS_WS' : 'LOCAL',
    };
  });
});

// ───────────────────────── 자산 추이 / 포트폴리오 ─────────────────────────

export const EQUITY_DATES: string[] = bizDays(TODAY, 90);
const KOSPI_LAST = 264718; // 2,647.18 (x100 정수)
const kospiSeries: number[] = (() => {
  const rnd = mulberry32(777);
  const v: number[] = new Array<number>(90).fill(0);
  v[89] = KOSPI_LAST;
  for (let i = 88; i >= 0; i -= 1) {
    const r = Math.round((rnd() + rnd() + rnd() - 1.5) * 2 * 70);
    v[i] = Math.round((v[i + 1] * 10000) / (10000 + r));
  }
  return v;
})();

const equityCache = new Map<string, EquityPoint[]>();
export function getEquitySeries(accountId: string): EquityPoint[] {
  const hit = equityCache.get(accountId);
  if (hit) return hit;
  const rnd = mulberry32(hashSeed(`equity|${accountId}`));
  const eq: number[] = new Array<number>(90).fill(0);
  eq[89] = totalEquityOf(accountId);
  for (let i = 88; i >= 0; i -= 1) {
    const r = Math.round((rnd() + rnd() + rnd() - 1.5) * 2 * 85 + 6);
    eq[i] = Math.round((eq[i + 1] * 10000) / (10000 + r));
  }
  const out = EQUITY_DATES.map((date, i): EquityPoint => ({
    date,
    equity: eq[i],
    dayPnl: i === 0 ? 0 : eq[i] - eq[i - 1],
    cumReturn: pct(eq[i] - eq[0], eq[0]),
    kospiCumReturn: pct(kospiSeries[i] - kospiSeries[0], kospiSeries[0]),
  }));
  equityCache.set(accountId, out);
  return out;
}

function maxDrawdownPct(values: number[]): number {
  let peak = values[0];
  let worst = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    const dd = ((v - peak) * 100) / peak;
    if (dd < worst) worst = dd;
  }
  return round2(worst);
}
function dailyReturns(values: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < values.length; i += 1) r.push(values[i] / values[i - 1] - 1);
  return r;
}
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
const stdev = (a: number[]): number => {
  const m = mean(a);
  return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / (a.length - 1));
};

export function getPortfolioAnalysis(accountId: string): PortfolioAnalysis {
  const acc = ACCOUNTS.find((a) => a.id === accountId);
  if (!acc) throw new Error(`unknown account ${accountId}`);
  const pos = POSITIONS.filter((p) => p.accountId === accountId);
  const invested = pos.reduce((a, p) => a + p.marketValue, 0);
  const cost = pos.reduce((a, p) => a + p.costBasis, 0);
  const totalPnl = invested - cost;
  const totalEquity = invested + acc.cash;
  const sectorMap = new Map<string, number>();
  pos.forEach((p) => sectorMap.set(p.sector, (sectorMap.get(p.sector) ?? 0) + p.marketValue));
  sectorMap.set('현금', acc.cash);
  const sectors = [...sectorMap.entries()].map(([sector, value]) => ({ sector, value, weight: pct(value, totalEquity) })).sort((a, b) => b.value - a.value);
  const contributions = pos.map((p) => ({ code: p.code, name: p.name, pnl: p.pnl, share: pct(p.pnl, totalPnl), pnlRate: p.pnlRate })).sort((a, b) => b.pnl - a.pnl);
  const series = getEquitySeries(accountId);
  const eqs = series.map((p) => p.equity);
  const rets = dailyReturns(eqs);
  const vol = stdev(rets);
  const betaW = pos.reduce((a, p) => a + getStock(p.code).beta * p.marketValue, 0) / totalEquity;
  const var95 = Math.round(totalEquity * 1.645 * vol);
  const sortedW = [...pos].sort((a, b) => b.marketValue - a.marketValue);
  const at = (back: number): number => eqs[eqs.length - 1 - back];
  const kat = (back: number): number => kospiSeries[kospiSeries.length - 1 - back];
  const pr = (label: string, back: number): PeriodReturn => ({ label, portfolio: pct(at(0) - at(back), at(back)), kospi: pct(kat(0) - kat(back), kat(back)) });
  return {
    accountId,
    totalEquity,
    investedValue: invested,
    cash: acc.cash,
    totalPnl,
    totalPnlRate: pct(totalPnl, cost),
    sectors,
    contributions,
    risk: {
      beta: round2(betaW),
      var95OneDay: var95,
      var95Rate: pct(var95, totalEquity),
      top1Weight: pct(sortedW[0].marketValue, totalEquity),
      top3Weight: pct(sortedW.slice(0, 3).reduce((a, p) => a + p.marketValue, 0), totalEquity),
      volatilityAnnual: round2(vol * Math.sqrt(252) * 100),
      maxDrawdown: maxDrawdownPct(eqs),
    },
    periodReturns: [pr('1일', 1), pr('1주', 5), pr('1개월', 21), pr('3개월', 89)],
  };
}

// ───────────────────────── 백테스트 리포트 ─────────────────────────

function buildBacktest(): BacktestReport {
  const N = 504;
  const dates = bizDays(TODAY, N);
  const rnd = mulberry32(424242);
  const CAP = 100_000_000;
  const strat: number[] = [CAP];
  const bench: number[] = [CAP];
  for (let i = 1; i < N; i += 1) {
    const shock = (rnd() + rnd() + rnd() - 1.5) * 2 * 90;
    const rb = Math.round(shock + 0);
    const rs = Math.round(shock * 0.6 + (rnd() + rnd() + rnd() - 1.5) * 2 * 45 + 6);
    strat.push(Math.round((strat[i - 1] * (10000 + rs)) / 10000));
    bench.push(Math.round((bench[i - 1] * (10000 + rb)) / 10000));
  }
  const curve: CurvePoint[] = dates.map((date, i) => ({ date, strategy: strat[i], benchmark: bench[i] }));
  let peak = strat[0];
  const drawdown: DrawdownPoint[] = dates.map((date, i) => {
    if (strat[i] > peak) peak = strat[i];
    return { date, drawdown: round2(((strat[i] - peak) * 100) / peak) };
  });
  // 월별 히트맵
  const monthEnd = new Map<string, number>();
  dates.forEach((d, i) => monthEnd.set(d.slice(0, 7), strat[i]));
  const keys = [...monthEnd.keys()];
  const years = [...new Set(keys.map((k) => Number(k.slice(0, 4))))];
  const heatmap: HeatmapRow[] = years.map((year) => {
    const months: (number | null)[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const k = `${year}-${pad2(m)}`;
      const end = monthEnd.get(k);
      if (end === undefined) {
        months.push(null);
        continue;
      }
      const prevKey = m === 1 ? `${year - 1}-12` : `${year}-${pad2(m - 1)}`;
      const start = monthEnd.get(prevKey) ?? CAP;
      months.push(pct(end - start, start));
    }
    const yEnd = [...monthEnd.entries()].filter(([k]) => k.startsWith(`${year}-`)).map(([, v]) => v);
    const yStart = monthEnd.get(`${year - 1}-12`) ?? CAP;
    return { year, months, total: pct(yEnd[yEnd.length - 1] - yStart, yStart) };
  });
  // 거래
  const trades: BacktestTrade[] = [];
  for (let i = 0; i < 140; i += 1) {
    const stock = STOCKS[Math.floor(rnd() * STOCKS.length)];
    const hold = 1 + Math.floor(rnd() * 30);
    const entryIdx = Math.floor((i * (N - 35)) / 140);
    trades.push({
      id: i + 1, code: stock.code, name: stock.name, entryDate: dates[entryIdx], exitDate: dates[entryIdx + hold], holdDays: hold,
      pnlRate: round2((rnd() + rnd() + rnd() - 1.5) * 12 + 1.9),
    });
  }
  const wins = trades.filter((t) => t.pnlRate > 0);
  const losses = trades.filter((t) => t.pnlRate <= 0);
  const sumWin = wins.reduce((a, t) => a + t.pnlRate, 0);
  const sumLoss = losses.reduce((a, t) => a + t.pnlRate, 0);
  let streak = 0;
  let maxStreak = 0;
  trades.forEach((t) => {
    streak = t.pnlRate <= 0 ? streak + 1 : 0;
    if (streak > maxStreak) maxStreak = streak;
  });
  const rs = dailyReturns(strat);
  const rb = dailyReturns(bench);
  const rf = 0.03 / 252;
  const ms = mean(rs);
  const vol = stdev(rs);
  const downside = Math.sqrt(rs.filter((x) => x < 0).reduce((a, x) => a + x * x, 0) / rs.length);
  const years2 = (N - 1) / 252;
  const total = pct(strat[N - 1] - CAP, CAP);
  const cagr = round2((Math.pow(strat[N - 1] / CAP, 1 / years2) - 1) * 100);
  const mdd = maxDrawdownPct(strat);
  const mb = mean(rb);
  let cov = 0;
  let varB = 0;
  rs.forEach((x, i) => {
    cov += (x - ms) * (rb[i] - mb);
    varB += (rb[i] - mb) * (rb[i] - mb);
  });
  const beta = cov / varB;
  const sorted = [...rs].sort((a, b) => a - b);
  return {
    summary: {
      name: '듀얼 모멘텀 + 변동성 필터', universe: 'KOSPI200 구성종목 중 시총 상위 50', period: { from: dates[0], to: dates[N - 1] },
      initialCapital: CAP, finalCapital: strat[N - 1], benchmark: 'KOSPI', rebalance: '월 1회(첫 영업일)', feeModel: '수수료 0.015% + 매도세 0.18% + 슬리피지 5bp',
    },
    curve, drawdown, heatmap,
    returns: {
      total, cagr, benchmarkTotal: pct(bench[N - 1] - CAP, CAP), excess: round2(total - pct(bench[N - 1] - CAP, CAP)),
      alpha: round2((ms - rf - beta * (mb - rf)) * 252 * 100), beta: round2(beta),
    },
    tradeStats: {
      count: trades.length, winRate: pct(wins.length, trades.length), profitFactor: round2(sumWin / Math.abs(sumLoss)),
      payoffRatio: round2(sumWin / wins.length / Math.abs(sumLoss / losses.length)), avgWin: round2(sumWin / wins.length),
      avgLoss: round2(sumLoss / losses.length), avgHoldDays: round2(trades.reduce((a, t) => a + t.holdDays, 0) / trades.length),
      maxWin: Math.max(...trades.map((t) => t.pnlRate)), maxLoss: Math.min(...trades.map((t) => t.pnlRate)), maxConsecutiveLosses: maxStreak,
    },
    riskMetrics: {
      sharpe: round2(((ms - rf) / vol) * Math.sqrt(252)), sortino: round2(((ms - rf) / downside) * Math.sqrt(252)),
      calmar: round2(cagr / Math.abs(mdd)), mdd, volatility: round2(vol * Math.sqrt(252) * 100),
      downsideDeviation: round2(downside * Math.sqrt(252) * 100), var95: round2(sorted[Math.floor(sorted.length * 0.05)] * 100),
    },
    factors: [
      { factor: '시장(MKT)', exposure: 0.82, tStat: 14.2, contribution: 6.1 },
      { factor: '규모(SMB)', exposure: -0.18, tStat: -1.9, contribution: -0.4 },
      { factor: '가치(HML)', exposure: -0.07, tStat: -0.8, contribution: -0.1 },
      { factor: '모멘텀(WML)', exposure: 0.46, tStat: 5.7, contribution: 3.3 },
      { factor: '퀄리티(QMJ)', exposure: 0.21, tStat: 2.4, contribution: 0.9 },
      { factor: '저변동(BAB)', exposure: 0.15, tStat: 1.7, contribution: 0.5 },
      { factor: '성장(GRW)', exposure: 0.09, tStat: 1.1, contribution: 0.2 },
    ],
    params: [
      { name: 'lookback_months', value: '12', range: '3 ~ 18', description: '모멘텀 산출 기간(개월)' },
      { name: 'skip_months', value: '1', range: '0 ~ 3', description: '최근 단기 반전 제외 기간' },
      { name: 'top_n', value: '10', range: '5 ~ 20', description: '편입 종목 수' },
      { name: 'vol_window', value: '60', range: '20 ~ 120', description: '변동성 산출 영업일 수' },
      { name: 'vol_cap', value: '35%', range: '20% ~ 50%', description: '연환산 변동성 상한(초과 시 비중 축소)' },
      { name: 'max_weight', value: '15%', range: '5% ~ 25%', description: '종목당 최대 비중' },
      { name: 'stop_loss', value: '-8%', range: '-3% ~ -15%', description: '개별 종목 손절 기준' },
    ],
    trades,
  };
}
export const BACKTEST: BacktestReport = buildBacktest();

// ───────────────────────── 전략 성과 / 복제 계좌 비교 ─────────────────────────

export type PerfKind = 'STRATEGY' | 'CLONE' | 'BASELINE';
/** LIVE_SIM = 실시간 시세 모의 운영 결과, BACKTEST = 과거 데이터 검증 결과 */
export type PerfBasis = 'LIVE_SIM' | 'BACKTEST';
export interface PerfPoint {
  date: string;
  equity: number;
  cumReturn: number;
}
export interface PerfStats {
  cumReturn: number;
  mdd: number;
  sharpe: number;
  winRate: number;
  payoffRatio: number;
  profitFactor: number;
  tradeCount: number;
  volatility: number;
}
export interface PerfSegment {
  label: string;
  strategy: number;
  baseline: number;
}
export interface PerfSeries {
  id: string;
  name: string;
  kind: PerfKind;
  basis: PerfBasis;
  initialCapital: number;
  series: PerfPoint[];
  stats: PerfStats;
  segments: PerfSegment[];
}

const PERF_CAPITAL = 100_000_000;
function buildPerf(id: string, name: string, kind: PerfKind, basis: PerfBasis, seed: number, driftBp: number, volBp: number, winProb: number): PerfSeries {
  const rnd = mulberry32(seed);
  const v: number[] = [PERF_CAPITAL];
  for (let i = 1; i < 90; i += 1) {
    const r = Math.round((rnd() + rnd() + rnd() - 1.5) * 2 * volBp + driftBp);
    v.push(Math.round((v[i - 1] * (10000 + r)) / 10000));
  }
  const base = kospiSeries.map((k) => Math.round((PERF_CAPITAL * k) / kospiSeries[0]));
  const seg = (label: string, a: number, b: number): PerfSegment => ({ label, strategy: pct(v[b] - v[a], v[a]), baseline: pct(base[b] - base[a], base[a]) });
  const n = 24 + Math.floor(rnd() * 30);
  const wins: number[] = [];
  const losses: number[] = [];
  for (let t = 0; t < n; t += 1) {
    if (rnd() < winProb) wins.push(1.5 + rnd() * 5);
    else losses.push(1 + rnd() * 3.5);
  }
  const sumW = wins.reduce((a, x) => a + x, 0);
  const sumL = losses.reduce((a, x) => a + x, 0);
  const rets = dailyReturns(v);
  const vol = stdev(rets);
  return {
    id, name, kind, basis, initialCapital: PERF_CAPITAL,
    series: EQUITY_DATES.map((date, i) => ({ date, equity: v[i], cumReturn: pct(v[i] - PERF_CAPITAL, PERF_CAPITAL) })),
    stats: {
      cumReturn: pct(v[89] - PERF_CAPITAL, PERF_CAPITAL),
      mdd: maxDrawdownPct(v),
      sharpe: round2(((mean(rets) - 0.03 / 252) / vol) * Math.sqrt(252)),
      winRate: pct(wins.length, n),
      payoffRatio: wins.length && losses.length ? round2(sumW / wins.length / (sumL / losses.length)) : 0,
      profitFactor: sumL > 0 ? round2(sumW / sumL) : 0,
      tradeCount: n,
      volatility: round2(vol * Math.sqrt(252) * 100),
    },
    segments: [seg('초반 30일', 0, 30), seg('중반 30일', 30, 60), seg('후반 30일', 60, 89), seg('최근 1주', 84, 89)],
  };
}

const PERF_PARAMS: Record<string, [number, number, number]> = {
  'STR-001': [5, 60, 0.58], 'STR-002': [7, 62, 0.6], 'STR-003': [8, 70, 0.56], 'STR-004': [2, 40, 0.5], 'STR-005': [3, 38, 0.54], 'STR-006': [3, 45, 0.6],
  'STR-007': [4, 48, 0.58], 'STR-008': [-2, 50, 0.42], 'STR-009': [1, 55, 0.5], 'STR-010': [6, 58, 0.6], 'STR-011': [7, 60, 0.62], 'STR-012': [4, 75, 0.52],
};
/** 전략별 성과. 승인 전 전략은 BACKTEST 기준. */
export const STRATEGY_PERFORMANCE: PerfSeries[] = STRATEGIES.map((s) => {
  const [d, v, w] = PERF_PARAMS[s.id];
  const live = s.approval === 'OPERATING' || s.approval === 'INACTIVE';
  return buildPerf(s.id, s.name, 'STRATEGY', live ? 'LIVE_SIM' : 'BACKTEST', hashSeed(`perf|${s.id}`), d, v, w);
});

/** 비교 기준(baseline): KOSPI 단순 보유, 같은 초기자본 */
export const BASELINE_PERF: PerfSeries = (() => {
  const base = kospiSeries.map((k) => Math.round((PERF_CAPITAL * k) / kospiSeries[0]));
  const rets = dailyReturns(base);
  const seg = (label: string, a: number, b: number): PerfSegment => ({ label, strategy: pct(base[b] - base[a], base[a]), baseline: pct(base[b] - base[a], base[a]) });
  return {
    id: 'BASELINE-KOSPI', name: 'KOSPI 단순 보유(baseline)', kind: 'BASELINE', basis: 'LIVE_SIM', initialCapital: PERF_CAPITAL,
    series: EQUITY_DATES.map((date, i) => ({ date, equity: base[i], cumReturn: pct(base[i] - PERF_CAPITAL, PERF_CAPITAL) })),
    stats: {
      cumReturn: pct(base[89] - PERF_CAPITAL, PERF_CAPITAL), mdd: maxDrawdownPct(base), sharpe: round2(((mean(rets) - 0.03 / 252) / stdev(rets)) * Math.sqrt(252)),
      winRate: 0, payoffRatio: 0, profitFactor: 0, tradeCount: 0, volatility: round2(stdev(rets) * Math.sqrt(252) * 100),
    },
    segments: [seg('초반 30일', 0, 30), seg('중반 30일', 30, 60), seg('후반 30일', 60, 89), seg('최근 1주', 84, 89)],
  };
})();

export interface CloneAccount {
  id: string;
  name: string;
  sourceType: 'MINE' | 'COPIED';
  sourceOwner: string;
  sourceStrategyName: string;
  mode: TradingMode;
  startedAt: string;
  currentEquity: number;
  perf: PerfSeries;
}
const cloneSeeds: [string, string, 'MINE' | 'COPIED', string, string, TradingMode, number, number, number][] = [
  ['ACC-CLONE-1', '내 전략 · 가격 돌파 v1', 'MINE', '나', '20일 고가 돌파 매수 v1', 'LOCAL', 5, 60, 0.58],
  ['ACC-CLONE-2', '복제 · 모멘텀 돌파', 'COPIED', 'investor_kim', '60일 모멘텀 돌파 + 손절', 'LOCAL', 6, 82, 0.55],
  ['ACC-CLONE-3', '복제 · 저변동 이평 교차', 'COPIED', 'quant_lee', '10/30 이평 교차 저변동 필터', 'KIS_PAPER', 3, 35, 0.6],
];
/** 내 전략과 다른 사람 전략을 복제해 별도 계좌에서 같은 조건으로 운영한 결과 */
export const CLONE_ACCOUNTS: CloneAccount[] = cloneSeeds.map(([id, name, sourceType, sourceOwner, sourceStrategyName, mode, d, v, w]) => {
  const perf = buildPerf(id, name, 'CLONE', 'LIVE_SIM', hashSeed(`clone|${id}`), d, v, w);
  return { id, name, sourceType, sourceOwner, sourceStrategyName, mode, startedAt: EQUITY_DATES[0], currentEquity: perf.series[89].equity, perf };
});

export interface ComparisonRow {
  id: string;
  name: string;
  kind: PerfKind;
  cumReturn: number;
  /** baseline 대비 초과수익(%p) */
  excess: number;
  mdd: number;
  sharpe: number;
  winRate: number;
  payoffRatio: number;
}
/** 전략 비교 표: baseline 1행 + 복제 계좌 3행 */
export function getComparisonRows(): ComparisonRow[] {
  return [BASELINE_PERF, ...CLONE_ACCOUNTS.map((c) => c.perf)].map((p) => ({
    id: p.id, name: p.name, kind: p.kind, cumReturn: p.stats.cumReturn, excess: round2(p.stats.cumReturn - BASELINE_PERF.stats.cumReturn),
    mdd: p.stats.mdd, sharpe: p.stats.sharpe, winRate: p.stats.winRate, payoffRatio: p.stats.payoffRatio,
  }));
}

// ───────────────────────── signal / 자동 주문 로그 ─────────────────────────

export type SignalValidation = 'PASSED' | 'REJECTED_RISK' | 'REJECTED_DUPLICATE' | 'REJECTED_NOT_ORDERABLE';
export interface SignalLog {
  id: string;
  at: string;
  strategyId: string;
  strategyName: string;
  accountId: string;
  code: string;
  name: string;
  side: Side;
  /** 조건 충족 문구(예: 가격 71,500원 돌파) */
  rule: string;
  triggerPrice: number;
  qty: number;
  validation: SignalValidation;
  rejectReason: string | null;
  orderId: string | null;
  orderStatus: OrderStatus | null;
  /** signal → 주문 생성 지연(ms) */
  latencyMs: number;
}

function ruleText(s: Strategy, price: number, side: Side): string {
  const p = formatPlain(price);
  switch (s.kind) {
    case 'PRICE_BREAKOUT_BUY': return `가격 ${p}원 돌파`;
    case 'STOP_LOSS': return `손절선 ${p}원 이탈`;
    case 'TAKE_PROFIT': return `익절 목표 ${p}원 도달`;
    case 'LOSS_RATE_SELL': return `손실률 한도 도달(${p}원)`;
    default: return side === 'BUY' ? `5일선이 20일선 상향 교차(${p}원)` : `5일선이 20일선 하향 교차(${p}원)`;
  }
}
function formatPlain(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export const SIGNAL_LOGS: SignalLog[] = (() => {
  const out: Omit<SignalLog, 'id'>[] = [];
  const rnd = mulberry32(5150);
  ORDERS.filter((o) => o.source === 'STRATEGY' && o.strategyId).forEach((o) => {
    const s = getStrategy(o.strategyId as string);
    const price = o.limitPrice ?? o.avgFillPrice ?? getStock(o.code).price;
    out.push({
      at: o.createdAt, strategyId: s.id, strategyName: s.name, accountId: o.accountId, code: o.code, name: o.name, side: o.side, rule: ruleText(s, price, o.side),
      triggerPrice: price, qty: o.qty, validation: 'PASSED', rejectReason: null, orderId: o.id, orderStatus: o.status, latencyMs: 40 + Math.floor(rnd() * 180),
    });
  });
  const days = DAILY_DATES.slice(110, 120);
  const riskReasons = ['주문 금액이 전략 한도(주문당 최대 금액) 초과', '종목 비중이 전략 한도 초과', '일일 최대 주문 수 도달'];
  const dupReasons = ['같은 종목·방향 미체결 주문 존재', '중복 차단 구간(300초) 내 동일 signal'];
  for (let j = 0; j < 56; j += 1) {
    const s = j % 11 === 10 ? getStrategy('STR-004') : OPERATING_STRATEGIES[Math.floor(rnd() * OPERATING_STRATEGIES.length)];
    const code = s.universe[Math.floor(rnd() * s.universe.length)];
    const stock = getStock(code);
    const ks = kindSide(s.kind);
    const side: Side = ks ?? (rnd() < 0.5 ? 'BUY' : 'SELL');
    const isPaused = s.engine === 'PAUSED';
    const validation: SignalValidation = isPaused ? 'REJECTED_NOT_ORDERABLE' : (['REJECTED_RISK', 'REJECTED_DUPLICATE', 'REJECTED_DUPLICATE', 'REJECTED_NOT_ORDERABLE'] as SignalValidation[])[j % 4];
    const day = isPaused ? DAILY_DATES[118 + (j % 2)] : days[Math.floor(rnd() * days.length)];
    const mins = 540 + Math.floor(rnd() * 380);
    let reason: string;
    if (validation === 'REJECTED_RISK') reason = riskReasons[j % riskReasons.length];
    else if (validation === 'REJECTED_DUPLICATE') reason = dupReasons[j % dupReasons.length];
    else reason = isPaused ? '엔진 일시정지 — 주문 불가' : '장 마감 이후 signal — 주문 보류';
    const price = stock.price + (rnd() < 0.5 ? 1 : -1) * stock.tickSize * (1 + Math.floor(rnd() * 3));
    out.push({
      at: `${day}T${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}:${pad2(Math.floor(rnd() * 60))}`, strategyId: s.id, strategyName: s.name,
      accountId: s.accountId ?? 'ACC-LOCAL', code, name: stock.name, side, rule: ruleText(s, price, side), triggerPrice: price,
      qty: Math.max(1, Math.floor(2_000_000 / stock.price)), validation, rejectReason: reason, orderId: null, orderStatus: null, latencyMs: 30 + Math.floor(rnd() * 120),
    });
  }
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out.map((x, i) => ({ id: `SIG-${String(i + 1).padStart(5, '0')}`, ...x }));
})();
STRATEGIES.forEach((s) => {
  const logs = SIGNAL_LOGS.filter((l) => l.strategyId === s.id);
  s.lastSignalAt = logs.length ? logs[logs.length - 1].at : null;
  s.signals24h = logs.filter((l) => l.at >= '2026-11-12T15:30:00').length;
});

// ───────────────────────── AI 전략 연구 ─────────────────────────

export type CandidateStatus = ApprovalStatus | 'REJECTED';
export interface EvidenceItem {
  kind: '뉴스' | '공시' | '금리' | '재무' | '과거 전략 성과' | '시장 레짐';
  title: string;
  date: string;
  /** 검색 관련도(%) */
  relevance: number;
}
export interface Revision {
  no: number;
  at: string;
  change: string;
  reason: string;
  sharpeBefore: number;
  sharpeAfter: number;
  result: 'IMPROVED' | 'NO_CHANGE' | 'REVERTED';
}
export interface CandidateBacktest {
  period: string;
  totalReturn: number;
  baselineReturn: number;
  mdd: number;
  sharpe: number;
  winRate: number;
  payoffRatio: number;
  /** 연간 회전율(%) */
  turnover: number;
}
export interface CandidateVersion {
  version: number;
  at: string;
  by: StrategyCreator | 'LLM(자동 수정)';
  note: string;
}
export interface AiCandidate {
  id: string;
  title: string;
  createdAt: string;
  status: CandidateStatus;
  linkedStrategyId: string | null;
  basedOnStrategyId: string | null;
  /** 근거 요약(LLM 설명) */
  rationale: string;
  evidence: EvidenceItem[];
  backtest: CandidateBacktest;
  riskSummary: string[];
  revisionLoop: { maxRevisions: number; maxParamChangePct: number; used: number; revisions: Revision[] };
  humanDecision: { state: 'PENDING' | 'APPROVED' | 'REJECTED'; by: string | null; at: string | null; comment: string | null };
  versions: CandidateVersion[];
}

const ev = (kind: EvidenceItem['kind'], title: string, date: string, relevance: number): EvidenceItem => ({ kind, title, date, relevance });
const rev = (no: number, at: string, change: string, reason: string, b: number, a: number, result: Revision['result']): Revision => ({ no, at, change, reason, sharpeBefore: b, sharpeAfter: a, result });
const bt = (totalReturn: number, mdd: number, sharpe: number, winRate: number, payoffRatio: number, turnover: number): CandidateBacktest => ({
  period: '2024-12-02 ~ 2026-11-12', totalReturn, baselineReturn: 32.76, mdd, sharpe, winRate, payoffRatio, turnover,
});
const decision = (state: 'PENDING' | 'APPROVED' | 'REJECTED', at: string | null, comment: string | null): AiCandidate['humanDecision'] => ({ state, by: at ? '사용자(본인)' : null, at, comment });
export const AI_CANDIDATES: AiCandidate[] = [
  {
    id: 'AI-001', title: '20일 고가 돌파 + 거래량 필터', createdAt: '2026-11-10', status: 'PENDING_APPROVAL', linkedStrategyId: 'STR-002', basedOnStrategyId: 'STR-001',
    rationale: '기존 돌파 전략의 손실 거래 다수가 거래량이 평균 이하인 돌파에서 발생했다. 거래량 1.5배 이상 조건을 추가하면 가짜 돌파를 줄일 수 있다.',
    evidence: [ev('과거 전략 성과', 'STR-001 손실 거래 38건 중 24건이 저거래량 돌파', '2026-11-09', 94), ev('시장 레짐', '10월 이후 박스권 확대 레짐 분석', '2026-11-08', 81), ev('뉴스', '외국인 수급 반전 보도 3건', '2026-11-07', 62)],
    backtest: bt(61.4, -7.9, 1.84, 64.2, 1.12, 410), riskSummary: ['거래 수가 v1 대비 31% 감소해 표본이 작아짐', '급등 초기 진입 지연 가능', '최대 낙폭은 v1(-9.4%)보다 개선'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 2, revisions: [rev(1, '2026-11-10T10:12', '거래량 배수 1.2 → 1.5', '저거래량 돌파 손실 비중이 높음', 1.51, 1.72, 'IMPROVED'), rev(2, '2026-11-10T10:40', '돌파 버퍼 50bp 유지, 손절 -4% → -3.5%', '낙폭 축소 시도', 1.72, 1.84, 'IMPROVED')] },
    humanDecision: decision('PENDING', null, null),
    versions: [{ version: 1, at: '2026-11-10', by: 'LLM', note: '초안 생성(DSL 변환 완료)' }, { version: 2, at: '2026-11-10', by: 'LLM(자동 수정)', note: '거래량 배수 조정' }, { version: 3, at: '2026-11-10', by: 'LLM(자동 수정)', note: '손절폭 조정, 검증 통과' }],
  },
  {
    id: 'AI-002', title: '10/30 이평 교차 + 손절 결합', createdAt: '2026-11-12', status: 'PENDING_APPROVAL', linkedStrategyId: 'STR-011', basedOnStrategyId: 'STR-010',
    rationale: '5/20 교차는 신호가 잦아 비용이 누적된다. 느린 이평으로 신호 빈도를 낮추고 손절을 결합해 하락 구간 손실을 제한한다.',
    evidence: [ev('과거 전략 성과', 'STR-010 회전율 520%, 비용 비중 상승', '2026-11-11', 90), ev('금리', '기준금리 동결 장기화 시나리오', '2026-11-06', 58), ev('재무', '반도체 업종 영업이익률 추정 상향', '2026-11-05', 55)],
    backtest: bt(48.9, -6.1, 1.71, 58.8, 1.31, 240), riskSummary: ['추세 전환 초입 진입이 늦음', '횡보 구간 휩소 손실은 v2 대비 감소', '해외 종목 환율 영향 미반영'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 1, revisions: [rev(1, '2026-11-12T09:30', '이평 5/20 → 10/30', '비용 대비 수익 개선', 1.52, 1.71, 'IMPROVED')] },
    humanDecision: decision('PENDING', null, null),
    versions: [{ version: 1, at: '2026-11-12', by: 'LLM', note: '초안 생성' }, { version: 2, at: '2026-11-12', by: 'LLM(자동 수정)', note: '이평 기간 변경, 검증 통과' }],
  },
  {
    id: 'AI-003', title: '5/20 이평 교차 + 60일 추세 필터', createdAt: '2026-10-05', status: 'OPERATING', linkedStrategyId: 'STR-010', basedOnStrategyId: 'STR-009',
    rationale: '횡보장에서 잦은 교차 손실이 발생했다. 60일선 위에서만 매수 신호를 허용해 역추세 진입을 줄인다.',
    evidence: [ev('과거 전략 성과', 'STR-009 횡보 구간 손실 집중', '2026-10-03', 92), ev('시장 레짐', '9월 박스권 레짐 분류', '2026-10-02', 76)],
    backtest: bt(55.2, -6.8, 1.63, 60.1, 1.18, 520), riskSummary: ['급락 후 반등 초입은 놓칠 수 있음', '신호 빈도 높음(비용 민감)'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 1, revisions: [rev(1, '2026-10-05T14:02', '추세 필터 기간 40 → 60', '필터가 너무 짧아 효과 미미', 1.21, 1.63, 'IMPROVED')] },
    humanDecision: decision('APPROVED', '2026-10-08T09:10', '손절 조건 확인 후 승인. KIS 모의 계좌에 한정.'),
    versions: [{ version: 1, at: '2026-10-05', by: 'LLM', note: '초안 생성' }, { version: 2, at: '2026-10-05', by: 'LLM(자동 수정)', note: '필터 기간 조정' }, { version: 3, at: '2026-10-08', by: 'USER', note: '승인, 운영 반영' }],
  },
  {
    id: 'AI-004', title: 'ATR 기반 가변 손절', createdAt: '2026-11-09', status: 'VALIDATING', linkedStrategyId: 'STR-005', basedOnStrategyId: 'STR-004',
    rationale: '고정 -4% 손절은 변동성 큰 종목에서 조기 청산이 잦다. ATR 2배로 손절폭을 종목별로 조정한다.',
    evidence: [ev('과거 전략 성과', '고변동 종목 조기 손절 후 반등 사례 17건', '2026-11-08', 88), ev('시장 레짐', '변동성 확대 레짐 진입', '2026-11-07', 70)],
    backtest: bt(21.3, -5.2, 1.12, 52.4, 1.05, 180), riskSummary: ['검증 진행 중(워크포워드 미완료)', '갭 하락 시 손절폭 초과 가능'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 2, revisions: [rev(1, '2026-11-09T15:20', 'ATR 배수 3 → 2', '손절폭 과대', 0.84, 1.01, 'IMPROVED'), rev(2, '2026-11-09T15:48', '최소 -3%, 최대 -7% 한도 추가', '극단값 방지', 1.01, 1.12, 'IMPROVED')] },
    humanDecision: decision('PENDING', null, null),
    versions: [{ version: 1, at: '2026-11-09', by: 'LLM', note: '초안 생성' }, { version: 2, at: '2026-11-09', by: 'LLM(자동 수정)', note: '한도 추가' }],
  },
  {
    id: 'AI-005', title: '20일 고가 돌파 + 변동성 필터', createdAt: '2026-11-12', status: 'CANDIDATE', linkedStrategyId: 'STR-003', basedOnStrategyId: 'STR-002',
    rationale: 'ATR 비율이 4%를 넘는 구간의 돌파는 되돌림이 크다. 변동성 확대 구간 진입을 제외하는 규칙을 후보로 제안한다.',
    evidence: [ev('시장 레짐', 'VIX 상승 구간 돌파 실패율 상승', '2026-11-11', 84), ev('뉴스', '지정학 이슈 관련 변동성 확대 보도', '2026-11-11', 60)],
    backtest: bt(0, 0, 0, 0, 0, 0), riskSummary: ['아직 백테스트 전(검증 대기열)', '자동 수정 이력 없음'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 0, revisions: [] },
    humanDecision: decision('PENDING', null, null),
    versions: [{ version: 1, at: '2026-11-12', by: 'LLM', note: '초안 생성(DSL 변환 완료)' }],
  },
  {
    id: 'AI-006', title: '변동성 축소 후 역추세 매수', createdAt: '2026-11-04', status: 'REJECTED', linkedStrategyId: null, basedOnStrategyId: null,
    rationale: '변동성 축소 직후 반등을 노리는 역추세 전략 아이디어. 수정 3회 후에도 위험 기준을 충족하지 못했다.',
    evidence: [ev('뉴스', '단기 과매도 반등 보도', '2026-11-03', 55), ev('금리', '장단기 금리차 축소', '2026-11-02', 48)],
    backtest: bt(-4.8, -19.6, -0.31, 41.2, 0.72, 690), riskSummary: ['MDD 기준(-12%) 초과', '샤프 0 미만', '수정 횟수 한도 도달로 루프 종료'],
    revisionLoop: { maxRevisions: 3, maxParamChangePct: 30, used: 3, revisions: [rev(1, '2026-11-04T11:05', '진입 RSI 30 → 25', '손실 거래 감소 시도', -0.52, -0.40, 'IMPROVED'), rev(2, '2026-11-04T11:32', '보유기간 10일 → 5일', '낙폭 축소 시도', -0.40, -0.31, 'IMPROVED'), rev(3, '2026-11-04T12:01', '필터 조건 추가(거래대금)', '표본 질 개선', -0.31, -0.33, 'NO_CHANGE')] },
    humanDecision: decision('REJECTED', '2026-11-05T09:20', 'MDD가 기준 초과. 아이디어 폐기.'),
    versions: [{ version: 1, at: '2026-11-04', by: 'LLM', note: '초안 생성' }, { version: 4, at: '2026-11-04', by: 'LLM(자동 수정)', note: '수정 한도 도달, 종료' }],
  },
];

// ───────────────────────── 사건 분석 ─────────────────────────

export type EventKind = 'NEWS' | 'DISCLOSURE' | 'MACRO';
export type SimulationStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
export interface Scenario {
  /** 시나리오 확률(%) — 세 시나리오 합 100 */
  probability: number;
  /** 예상 영향률(%) */
  expectedImpactPct: number;
  /** 예상 영향 기간 */
  horizon: string;
  narrative: string;
}
export interface AffectedStock {
  code: string;
  name: string;
  direction: 'up' | 'down' | 'flat';
  impactPct: number;
}
export interface EvidenceDoc {
  title: string;
  source: string;
  date: string;
}
export interface MarketEvent {
  id: string;
  at: string;
  kind: EventKind;
  /** 사건 유형 분류 결과 */
  category: string;
  title: string;
  source: string;
  summary: string;
  scenarios: { bull: Scenario; neutral: Scenario; bear: Scenario };
  affectedSectors: string[];
  affectedStocks: AffectedStock[];
  evidenceDocs: EvidenceDoc[];
  simulation: { status: SimulationStatus; engine: string; startedAt: string | null; finishedAt: string | null; progress: number; scenarioCount: number };
}

const sc = (probability: number, expectedImpactPct: number, horizon: string, narrative: string): Scenario => ({ probability, expectedImpactPct, horizon, narrative });
const st = (code: string, direction: AffectedStock['direction'], impactPct: number): AffectedStock => ({ code, name: getStock(code).name, direction, impactPct });
const doc = (title: string, source: string, date: string): EvidenceDoc => ({ title, source, date });
const sim = (status: SimulationStatus, startedAt: string | null, finishedAt: string | null, progress: number): MarketEvent['simulation'] => ({
  status, engine: 'MiroFish + 로컬 LLM', startedAt, finishedAt, progress, scenarioCount: status === 'DONE' ? 3 : 0,
});
type EventSeed = [string, string, EventKind, string, string, string, string, [Scenario, Scenario, Scenario], string[], AffectedStock[], EvidenceDoc[], MarketEvent['simulation']];
const EVENT_SEEDS: EventSeed[] = [
  ['2026-11-13T08:10:00', '', 'MACRO', '금리 결정', '한국은행 기준금리 동결, 인하 시점 시사', '한국은행', '금융통화위원회가 기준금리를 동결하고 하반기 인하 가능성을 언급했다.', [sc(35, 2.1, '1~2주', '인하 기대가 선반영되며 성장주 중심 반등'), sc(45, 0.4, '3~5일', '이미 반영된 재료로 제한적 반응'), sc(20, -1.6, '1주', '인하 지연 해석 시 금융·성장주 약세')], ['금융', 'IT서비스', '반도체'], [st('105560', 'up', 1.2), st('035420', 'up', 1.8), st('005930', 'flat', 0.3)], [doc('금융통화위원회 통화정책방향', '한국은행', '2026-11-13'), doc('금리 동결 후 시장 반응 분석', '증권사 리서치', '2026-11-13')], sim('DONE', '2026-11-13T08:15:00', '2026-11-13T08:42:00', 100)],
  ['2026-11-13T07:30:00', '', 'DISCLOSURE', '실적 발표', '삼성전자 3분기 확정 실적 공시', 'DART', '3분기 영업이익이 컨센서스를 소폭 상회했다. 메모리 가격 반등 영향.', [sc(40, 3.2, '3~5일', '메모리 업황 회복 확인으로 외국인 순매수'), sc(40, 0.8, '1~3일', '컨센서스 수준으로 제한적 반응'), sc(20, -2.0, '1주', '4분기 가이던스 우려로 차익 실현')], ['반도체'], [st('005930', 'up', 2.1), st('000660', 'up', 2.6)], [doc('분기보고서(3분기)', 'DART', '2026-11-13'), doc('메모리 가격 동향', '시장조사', '2026-11-10')], sim('DONE', '2026-11-13T07:40:00', '2026-11-13T08:05:00', 100)],
  ['2026-11-12T22:40:00', '', 'NEWS', '정책/규제', '미국 반도체 수출 규제 범위 확대 보도', 'Reuters', '첨단 반도체 장비·AI 가속기 수출 규제 대상 확대 검토 보도.', [sc(15, 1.0, '1주', '규제 영향 제한적, 국내 장비주 반사이익'), sc(35, -1.2, '1~2주', '불확실성 확대로 반도체 약세'), sc(50, -3.8, '2~4주', '중국 매출 비중 높은 종목 중심 하락')], ['반도체'], [st('000660', 'down', -3.1), st('005930', 'down', -2.2), st('NVDA', 'down', -4.0)], [doc('수출 규제 확대 검토 보도', 'Reuters', '2026-11-12'), doc('규제 대상 품목 비교', '증권사 리서치', '2026-11-13')], sim('RUNNING', '2026-11-13T09:00:00', null, 62)],
  ['2026-11-12T16:00:00', '', 'NEWS', '공급망', 'LG에너지솔루션 북미 신규 수주 보도', '연합뉴스', '북미 완성차 업체와 신규 배터리 공급 계약 체결 보도.', [sc(45, 4.5, '1~2주', '수주 가시성 확보로 2차전지 동반 강세'), sc(40, 1.2, '3~5일', '이미 알려진 수주로 제한적'), sc(15, -1.5, '1주', '계약 규모 불확실성')], ['2차전지', '자동차'], [st('373220', 'up', 3.2), st('247540', 'up', 2.4), st('005380', 'flat', 0.2)], [doc('북미 공급 계약 보도', '연합뉴스', '2026-11-12'), doc('수주 잔고 추이', '회사 IR', '2026-10-30')], sim('DONE', '2026-11-12T16:30:00', '2026-11-12T17:05:00', 100)],
  ['2026-11-12T09:20:00', '', 'MACRO', '물가·고용', '미국 10월 CPI 예상치 하회', 'BLS', '근원 CPI가 예상보다 낮아 금리 인하 기대가 커졌다.', [sc(50, 2.8, '1~2주', '위험자산 선호 확대, 기술주 강세'), sc(35, 0.5, '2~3일', '일시적 반응 후 보합'), sc(15, -1.0, '1주', '경기 둔화 우려로 되돌림')], ['IT하드웨어', '반도체', 'IT서비스'], [st('NVDA', 'up', 3.4), st('AAPL', 'up', 1.6), st('035720', 'up', 2.0)], [doc('10월 소비자물가지수', 'BLS', '2026-11-12'), doc('CPI 발표 직후 선물 반응', '시장 데이터', '2026-11-12')], sim('DONE', '2026-11-12T09:40:00', '2026-11-12T10:12:00', 100)],
  ['2026-11-11T14:00:00', '', 'DISCLOSURE', 'M&A', '카카오 자회사 지분 매각 공시', 'DART', '비핵심 자회사 지분 일부 매각 결정. 재무구조 개선 목적.', [sc(30, 3.0, '3~5일', '재무 개선 기대로 반등'), sc(50, 0.6, '1~3일', '규모가 작아 제한적'), sc(20, -1.8, '1주', '성장 동력 축소 우려')], ['IT서비스'], [st('035720', 'up', 1.4), st('035420', 'flat', 0.1)], [doc('주요사항보고서(지분 처분)', 'DART', '2026-11-11')], sim('DONE', '2026-11-11T14:20:00', '2026-11-11T14:48:00', 100)],
  ['2026-11-11T09:00:00', '', 'NEWS', '원자재', '철강 감산 합의 및 철광석 가격 하락', '한국경제', '주요 철강사들이 감산에 합의했고 철광석 가격은 하락했다.', [sc(30, 2.5, '1~2주', '감산으로 마진 개선 기대'), sc(45, 0.2, '3~5일', '수요 부진 지속으로 제한적'), sc(25, -2.2, '2주', '중국 수출 증가 우려')], ['철강'], [st('005490', 'up', 1.1)], [doc('감산 합의 보도', '한국경제', '2026-11-11'), doc('철광석 가격 추이', '시장 데이터', '2026-11-11')], sim('QUEUED', null, null, 0)],
  ['2026-11-10T18:00:00', '', 'DISCLOSURE', '임상/허가', '셀트리온 신규 바이오시밀러 허가 공시', 'DART', '유럽에서 신규 바이오시밀러 품목 허가를 획득했다.', [sc(40, 3.8, '1~2주', '매출 확대 기대'), sc(45, 1.0, '3~5일', '허가 일정이 예상 범위'), sc(15, -0.8, '1주', '경쟁 심화 우려')], ['바이오'], [st('068270', 'up', 2.8)], [doc('품목허가 공시', 'DART', '2026-11-10'), doc('유럽 바이오시밀러 시장 점유율', '시장조사', '2026-10-28')], sim('DONE', '2026-11-10T18:20:00', '2026-11-10T18:50:00', 100)],
  ['2026-11-10T10:00:00', '', 'MACRO', '환율', '원/달러 환율 1,400원 돌파 시도', '서울외환시장', '달러 강세와 외국인 매도로 환율이 상승했다.', [sc(25, 1.5, '1주', '수출주 환차익 기대'), sc(40, -0.5, '3~5일', '외국인 수급 부담으로 약보합'), sc(35, -2.4, '1~2주', '환율 급등 시 외국인 이탈 가속')], ['자동차', '반도체', '금융'], [st('005380', 'up', 1.0), st('105560', 'down', -1.4), st('005930', 'down', -0.9)], [doc('환율 동향 점검', '서울외환시장', '2026-11-10'), doc('외국인 수급 현황', '거래소', '2026-11-10')], sim('FAILED', '2026-11-10T10:30:00', '2026-11-10T10:41:00', 35)],
  ['2026-11-07T20:00:00', '', 'NEWS', '지정학', '중동 긴장 고조, 유가 급등', 'Bloomberg', '중동 지역 긴장 고조로 국제 유가가 급등했다.', [sc(20, 1.8, '1주', '에너지·정유 수혜'), sc(35, -0.9, '1~2주', '비용 부담으로 소비·제조 약세'), sc(45, -3.0, '2~3주', '공급 불안 장기화 시 위험자산 전반 하락')], ['철강', '자동차', '반도체'], [st('005380', 'down', -1.8), st('005490', 'down', -1.5)], [doc('유가 급등 보도', 'Bloomberg', '2026-11-07'), doc('원유 재고 동향', 'EIA', '2026-11-06')], sim('DONE', '2026-11-08T09:00:00', '2026-11-08T09:35:00', 100)],
  ['2026-11-06T15:00:00', '', 'NEWS', '실적 발표', 'Tesla 인도량 가이던스 하향', 'CNBC', '분기 인도량 전망치를 하향 조정했다.', [sc(10, 2.0, '3~5일', '저가 매수세 유입'), sc(35, -1.0, '1주', '부진 반영 후 보합권'), sc(55, -4.6, '1~2주', '성장 둔화 우려 확산')], ['자동차', '2차전지'], [st('TSLA', 'down', -5.2), st('373220', 'down', -1.1), st('005380', 'down', -0.7)], [doc('인도량 전망 하향', 'CNBC', '2026-11-06'), doc('전기차 수요 동향', '시장조사', '2026-10-30')], sim('DONE', '2026-11-06T15:30:00', '2026-11-06T16:00:00', 100)],
  ['2026-11-05T11:00:00', '', 'MACRO', '금리 결정', '미 연준 의사록, 인하 속도 신중론', 'FOMC', '의사록에서 인하 속도에 신중해야 한다는 의견이 다수였다.', [sc(20, 1.2, '1주', '신중론에도 인하 경로 유지 해석'), sc(40, -0.3, '3~5일', '불확실성 속 관망'), sc(40, -2.1, '1~2주', '금리 상단 장기화로 성장주 압박')], ['IT서비스', 'IT하드웨어', '반도체'], [st('NVDA', 'down', -2.5), st('AAPL', 'down', -1.1), st('035420', 'down', -1.4)], [doc('FOMC 의사록', 'FOMC', '2026-11-05'), doc('금리 선물 반영 확률', '시장 데이터', '2026-11-05')], sim('QUEUED', null, null, 0)],
];
export const MARKET_EVENTS: MarketEvent[] = EVENT_SEEDS.map(([at, , kind, category, title, source, summary, [bull, neutral, bear], affectedSectors, affectedStocks, evidenceDocs, simulation], i) => ({
  id: `EVT-${String(i + 1).padStart(3, '0')}`, at, kind, category, title, source, summary, scenarios: { bull, neutral, bear }, affectedSectors, affectedStocks, evidenceDocs, simulation,
}));

// ───────────────────────── 시장 데이터 수집 현황 ─────────────────────────

export type ConnStatus = 'CONNECTED' | 'DEGRADED' | 'DISCONNECTED';
export interface CollectorChannel {
  channel: 'WS' | 'REST';
  status: ConnStatus;
  latencyMs: number;
  lastMessageAt: string;
}
export interface CollectorSource {
  id: 'UPBIT' | 'KIS';
  name: string;
  status: ConnStatus;
  connectedSince: string;
  reconnects24h: number;
  subscribedSymbols: number;
  wsSlotsUsed: number;
  wsSlotsMax: number;
  channels: CollectorChannel[];
}
export interface LatencyPoint {
  time: string;
  upbitMs: number;
  kisMs: number;
  eventsPerSec: number;
}
export interface RedisPriceRow {
  key: string;
  name: string;
  price: number;
  updatedAt: string;
  ageMs: number;
}
export interface PostgresTable {
  name: string;
  rows: number;
  lastBatchAt: string;
}
export interface CollectorError {
  id: string;
  at: string;
  source: 'UPBIT' | 'KIS' | 'REDIS' | 'POSTGRES' | 'BUFFER';
  level: 'WARN' | 'ERROR';
  code: string;
  message: string;
  resolved: boolean;
}
export interface CollectorStatus {
  asOf: string;
  sources: CollectorSource[];
  latency: LatencyPoint[];
  redis: { status: ConnStatus; lastUpdateAt: string; keys: number; memoryMb: number; hitRate: number; latest: RedisPriceRow[] };
  postgres: { status: ConnStatus; totalRows: number; todayRows: number; batches24h: number; avgBatchSize: number; avgBatchMs: number; failedBatches24h: number; lastBatchAt: string; tables: PostgresTable[] };
  buffer: { pending: number; capacity: number; usagePct: number; flushPolicy: string; lastFlushAt: string; dropped24h: number };
  errors: CollectorError[];
}

function buildCollector(): CollectorStatus {
  const rnd = mulberry32(31337);
  const latency: LatencyPoint[] = [];
  for (let m = 0; m < 60; m += 1) {
    const total = 15 * 60 + 31 - 60 + m;
    const spike = m >= 41 && m <= 44 ? 120 : 0;
    latency.push({
      time: `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`,
      upbitMs: 22 + Math.floor(rnd() * 30),
      kisMs: 48 + Math.floor(rnd() * 50) + spike,
      eventsPerSec: 180 + Math.floor(rnd() * 140),
    });
  }
  const latestCodes = ['005930', '000660', '035420', '373220', '005380', 'NVDA', 'AAPL', 'TSLA'];
  const latest: RedisPriceRow[] = latestCodes.map((c, i) => {
    const s = getStock(c);
    const age = 120 + Math.floor(rnd() * 900) + i * 40;
    return { key: `price:${c}`, name: s.name, price: s.price, updatedAt: `2026-11-13T15:30:0${Math.max(0, 4 - Math.floor(age / 1000))}`, ageMs: age };
  });
  const errSeeds: [string, CollectorError['source'], CollectorError['level'], string, string, boolean][] = [
    ['2026-11-13T15:12:40', 'KIS', 'WARN', 'KIS_REST_SLOW', 'REST 현재가 조회 응답 지연(1.8s)', true],
    ['2026-11-13T15:09:11', 'KIS', 'WARN', 'KIS_REST_SLOW', 'REST 현재가 조회 응답 지연(2.2s)', false],
    ['2026-11-13T14:58:02', 'UPBIT', 'WARN', 'WS_PING_TIMEOUT', 'WebSocket ping 응답 지연, 재전송', true],
    ['2026-11-13T14:21:33', 'BUFFER', 'WARN', 'BUFFER_HIGH_WATERMARK', '이벤트 버퍼 사용률 80% 초과', true],
    ['2026-11-13T13:44:50', 'POSTGRES', 'ERROR', 'BATCH_INSERT_RETRY', 'batch insert 일시 실패, 재시도 성공(2회차)', true],
    ['2026-11-13T12:03:27', 'KIS', 'ERROR', 'WS_RECONNECT', 'WebSocket 연결 끊김, 재연결 성공', true],
    ['2026-11-13T11:15:09', 'REDIS', 'WARN', 'REDIS_SLOW_COMMAND', 'SET 명령 지연 35ms', true],
    ['2026-11-13T10:48:44', 'UPBIT', 'WARN', 'PARSE_SKIP', '알 수 없는 필드 포함 메시지 건너뜀', true],
    ['2026-11-13T10:02:18', 'KIS', 'WARN', 'WS_SLOT_NEAR_LIMIT', 'WebSocket 구독 슬롯 90% 사용', false],
    ['2026-11-13T09:31:55', 'POSTGRES', 'WARN', 'BATCH_SLOW', 'batch insert 1.9s 소요', true],
    ['2026-11-13T09:00:07', 'KIS', 'ERROR', 'TOKEN_REFRESH', '접근 토큰 갱신 실패 후 재시도 성공', true],
    ['2026-11-13T08:55:30', 'UPBIT', 'WARN', 'WS_PING_TIMEOUT', 'WebSocket ping 응답 지연', true],
    ['2026-11-12T22:14:02', 'BUFFER', 'ERROR', 'BUFFER_DROP', '버퍼 가득 참, 이벤트 12건 폐기', true],
    ['2026-11-12T20:40:31', 'REDIS', 'WARN', 'REDIS_CONN_RESET', '연결 재설정 후 복구', true],
    ['2026-11-12T16:20:18', 'KIS', 'WARN', 'KIS_REST_RATE_LIMIT', '초당 호출 제한 근접, 호출 간격 조정', true],
    ['2026-11-12T14:05:45', 'UPBIT', 'ERROR', 'WS_RECONNECT', 'WebSocket 연결 끊김, 재연결 성공', true],
    ['2026-11-12T11:33:12', 'POSTGRES', 'WARN', 'BATCH_SLOW', 'batch insert 2.4s 소요', true],
    ['2026-11-12T10:10:00', 'KIS', 'WARN', 'PARSE_SKIP', '체결 통보 형식 불일치 건너뜀', true],
    ['2026-11-12T09:02:29', 'KIS', 'ERROR', 'WS_AUTH', '실시간 접속키 만료, 재발급 성공', true],
    ['2026-11-11T15:41:08', 'REDIS', 'WARN', 'REDIS_MEMORY_HIGH', '메모리 사용률 75% 초과', true],
  ];
  return {
    asOf: FIXED_NOW,
    sources: [
      { id: 'UPBIT', name: 'Upbit', status: 'CONNECTED', connectedSince: '2026-11-13T00:00:12', reconnects24h: 1, subscribedSymbols: 24, wsSlotsUsed: 24, wsSlotsMax: 100,
        channels: [{ channel: 'WS', status: 'CONNECTED', latencyMs: 31, lastMessageAt: '2026-11-13T15:30:04' }] },
      { id: 'KIS', name: '한국투자증권', status: 'DEGRADED', connectedSince: '2026-11-13T12:03:30', reconnects24h: 3, subscribedSymbols: 41, wsSlotsUsed: 37, wsSlotsMax: 41,
        channels: [{ channel: 'WS', status: 'CONNECTED', latencyMs: 84, lastMessageAt: '2026-11-13T15:30:03' }, { channel: 'REST', status: 'DEGRADED', latencyMs: 1850, lastMessageAt: '2026-11-13T15:29:12' }] },
    ],
    latency,
    redis: { status: 'CONNECTED', lastUpdateAt: '2026-11-13T15:30:04', keys: 1284, memoryMb: 186, hitRate: 99.4, latest },
    postgres: {
      status: 'CONNECTED', totalRows: 48_215_630, todayRows: 1_284_906, batches24h: 2_566, avgBatchSize: 500, avgBatchMs: 412, failedBatches24h: 2, lastBatchAt: '2026-11-13T15:30:00',
      tables: [
        { name: 'market_tick_history', rows: 36_902_114, lastBatchAt: '2026-11-13T15:30:00' },
        { name: 'market_candle_1m', rows: 9_420_315, lastBatchAt: '2026-11-13T15:30:00' },
        { name: 'market_candle_1d', rows: 1_893_201, lastBatchAt: '2026-11-13T15:30:00' },
      ],
    },
    buffer: { pending: 212, capacity: 5000, usagePct: 4.24, flushPolicy: '5초 또는 500건', lastFlushAt: '2026-11-13T15:30:00', dropped24h: 12 },
    errors: errSeeds.map(([at, source, level, code, message, resolved], i) => ({ id: `ERR-${String(i + 1).padStart(3, '0')}`, at, source, level, code, message, resolved })),
  };
}
export const COLLECTOR_STATUS: CollectorStatus = buildCollector();

// ───────────────────────── 체결/손익 집계 ─────────────────────────

export interface SymbolPnl {
  code: string;
  name: string;
  market: MarketType;
  tradeCount: number;
  buyQty: number;
  sellQty: number;
  buyAmount: number;
  sellAmount: number;
  fees: number;
  taxes: number;
  /** 이동평균 원가법 실현손익(원). 보유분 없는 매도는 현재가 97% 원가로 가정 */
  realizedPnl: number;
  realizedRate: number;
  unrealizedPnl: number;
  /** 전략 자동 체결 비중(%, 체결금액 기준) */
  strategyShare: number;
}
export function getSymbolPnl(accountId?: string): SymbolPnl[] {
  const exs = EXECUTIONS.filter((e) => !accountId || e.accountId === accountId);
  const orderMap = new Map(ORDERS.map((o) => [o.id, o]));
  const rows = new Map<string, SymbolPnl & { stratAmount: number; invQty: number; invCost: number; sellCost: number }>();
  exs.forEach((e) => {
    const key = e.code;
    const r = rows.get(key) ?? { code: e.code, name: e.name, market: e.market, tradeCount: 0, buyQty: 0, sellQty: 0, buyAmount: 0, sellAmount: 0, fees: 0, taxes: 0, realizedPnl: 0, realizedRate: 0, unrealizedPnl: 0, strategyShare: 0, stratAmount: 0, invQty: 0, invCost: 0, sellCost: 0 };
    r.tradeCount += 1;
    r.fees += e.fee;
    r.taxes += e.tax;
    if (orderMap.get(e.orderId)?.source === 'STRATEGY') r.stratAmount += e.amount;
    if (e.side === 'BUY') {
      r.buyQty += e.qty;
      r.buyAmount += e.amount;
      r.invQty += e.qty;
      r.invCost += e.amount;
    } else {
      r.sellQty += e.qty;
      r.sellAmount += e.amount;
      const avg = r.invQty > 0 ? Math.round(r.invCost / r.invQty) : Math.round((e.price * 97) / 100);
      const used = Math.min(e.qty, r.invQty);
      const cost = used * avg + (e.qty - used) * Math.round((e.price * 97) / 100);
      r.invQty -= used;
      r.invCost -= used * avg;
      r.sellCost += cost;
      r.realizedPnl += e.amount - cost - e.fee - e.tax;
    }
    rows.set(key, r);
  });
  return [...rows.values()].map((r) => {
    const unreal = POSITIONS.filter((p) => p.code === r.code && (!accountId || p.accountId === accountId)).reduce((a, p) => a + p.pnl, 0);
    const total = r.buyAmount + r.sellAmount;
    return {
      code: r.code, name: r.name, market: r.market, tradeCount: r.tradeCount, buyQty: r.buyQty, sellQty: r.sellQty, buyAmount: r.buyAmount, sellAmount: r.sellAmount,
      fees: r.fees, taxes: r.taxes, realizedPnl: r.realizedPnl, realizedRate: r.sellCost > 0 ? pct(r.realizedPnl, r.sellCost) : 0, unrealizedPnl: unreal,
      strategyShare: pct(r.stratAmount, total),
    };
  }).sort((a, b) => b.realizedPnl - a.realizedPnl);
}

export interface AccountPnl {
  accountId: string;
  initialCapital: number;
  cash: number;
  available: number;
  marketValue: number;
  totalEquity: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalPnl: number;
  totalReturn: number;
}
export function getAccountPnl(accountId: string): AccountPnl {
  const acc = ACCOUNTS.find((a) => a.id === accountId);
  if (!acc) throw new Error(`unknown account ${accountId}`);
  const pos = POSITIONS.filter((p) => p.accountId === accountId);
  const marketValue = pos.reduce((a, p) => a + p.marketValue, 0);
  const unrealized = pos.reduce((a, p) => a + p.pnl, 0);
  const realized = getSymbolPnl(accountId).reduce((a, r) => a + r.realizedPnl, 0);
  const totalEquity = marketValue + acc.cash;
  return {
    accountId, initialCapital: acc.initialCapital, cash: acc.cash, available: acc.available, marketValue, totalEquity, realizedPnl: realized, unrealizedPnl: unrealized,
    totalPnl: realized + unrealized, totalReturn: pct(totalEquity - acc.initialCapital, acc.initialCapital),
  };
}

// ───────────────────────── 셸 / 홈 ─────────────────────────

export const NAV_GROUPS: NavGroup[] = [
  { group: '개요', items: [{ key: 'home', label: '홈' }, { key: 'account', label: '계좌·포지션' }, { key: 'portfolio', label: '포트폴리오' }] },
  { group: '트레이딩', items: [{ key: 'order', label: '주문창' }, { key: 'history', label: '거래 내역' }] },
  { group: '전략', items: [{ key: 'strategy', label: '전략 관리' }, { key: 'compare', label: '전략 비교' }, { key: 'research', label: 'AI 전략 연구' }, { key: 'events', label: '사건 분석' }] },
  { group: '분석', items: [{ key: 'chart', label: '차트' }, { key: 'backtest', label: '백테스트 리포트' }, { key: 'collector', label: '시장 데이터 수집 현황' }] },
];
export const DATA_UPDATED_AT = FIXED_NOW;
export const NOTIFICATIONS: Notification[] = [
  { id: 'N-1', level: 'INFO', title: '자동 주문 체결', message: '전략 «5/20 이평 교차 + 추세 필터 v2»가 생성한 주문이 체결되었습니다', at: '2026-11-13T10:02:26', read: false },
  { id: 'N-2', level: 'WARN', title: '승인 대기 전략', message: '승인 대기 전략 2건이 있습니다. 승인 전에는 주문이 생성되지 않습니다', at: '2026-11-13T09:40:00', read: false },
  { id: 'N-3', level: 'ERROR', title: '엔진 일시정지', message: '전략 «평단 대비 -4% 손절 v1» 엔진이 일시정지 상태입니다(signal은 주문 불가)', at: '2026-11-13T09:05:12', read: false },
  { id: 'N-4', level: 'WARN', title: '시세 수집 지연', message: '한국투자증권 REST 응답 지연 1.85초 감지', at: '2026-11-13T15:12:40', read: false },
  { id: 'N-5', level: 'INFO', title: '사건 시뮬레이션 완료', message: '«삼성전자 3분기 확정 실적 공시» 시나리오 3종이 생성되었습니다', at: '2026-11-13T08:42:00', read: true },
  { id: 'N-6', level: 'INFO', title: 'AI 후보 검증 통과', message: '«10/30 이평 교차 + 손절 결합»이 검증을 통과해 승인 대기로 이동했습니다', at: '2026-11-12T09:35:00', read: true },
];
export const MARKET_INDICES: MarketIndex[] = [
  { name: 'KOSPI', value: 264718, change: 1842, changeRate: 0.7 },
  { name: 'KOSDAQ', value: 83265, change: -214, changeRate: -0.26 },
  { name: 'NASDAQ', value: 1865_432, change: 12_105, changeRate: 0.65 },
  { name: 'USD/KRW', value: 1380_00, change: 0, changeRate: 0 },
];
/** 지수·환율 값은 x100 정수(소수 둘째 자리 보존). 표시 시 /100. */
export const INDEX_SCALE = 100;

export interface HomeSummary {
  totalEquity: number;
  dayPnl: number;
  dayPnlRate: number;
  totalPnl: number;
  totalPnlRate: number;
  cash: number;
  cashRatio: number;
  openOrderCount: number;
  todayExecutionCount: number;
  topMovers: Stock[];
  recentExecutions: Execution[];
  engine: { total: number; running: number; paused: number; stopped: number; notDeployed: number };
  pendingApprovalCount: number;
  validatingCount: number;
  collector: { id: string; name: string; status: ConnStatus; wsLatencyMs: number }[];
  /** 전략이 만든 최근 주문 5건 */
  recentAutoOrders: Order[];
}
export function getHomeSummary(): HomeSummary {
  const analyses = ACCOUNTS.map((a) => getPortfolioAnalysis(a.id));
  const totalEquity = analyses.reduce((a, p) => a + p.totalEquity, 0);
  const cash = analyses.reduce((a, p) => a + p.cash, 0);
  const totalPnl = analyses.reduce((a, p) => a + p.totalPnl, 0);
  const cost = POSITIONS.reduce((a, p) => a + p.costBasis, 0);
  const dayPnl = POSITIONS.reduce((a, p) => a + p.dayPnl, 0);
  const count = (e: EngineState): number => STRATEGIES.filter((s) => s.engine === e).length;
  return {
    totalEquity, dayPnl, dayPnlRate: pct(dayPnl, totalEquity - dayPnl), totalPnl, totalPnlRate: pct(totalPnl, cost), cash, cashRatio: pct(cash, totalEquity),
    openOrderCount: ORDERS.filter((o) => o.status === 'PENDING' || o.status === 'PARTIAL').length,
    todayExecutionCount: EXECUTIONS.filter((e) => e.executedAt.startsWith(TODAY)).length,
    topMovers: [...STOCKS].sort((a, b) => Math.abs(b.changeRate) - Math.abs(a.changeRate)).slice(0, 5),
    recentExecutions: EXECUTIONS.slice(-6).reverse(),
    engine: { total: STRATEGIES.length, running: count('RUNNING'), paused: count('PAUSED'), stopped: count('STOPPED'), notDeployed: count('NOT_DEPLOYED') },
    pendingApprovalCount: STRATEGIES.filter((s) => s.approval === 'PENDING_APPROVAL').length,
    validatingCount: STRATEGIES.filter((s) => s.approval === 'VALIDATING').length,
    collector: COLLECTOR_STATUS.sources.map((s) => ({ id: s.id, name: s.name, status: s.status, wsLatencyMs: (s.channels.find((c) => c.channel === 'WS') ?? s.channels[0]).latencyMs })),
    recentAutoOrders: ORDERS.filter((o) => o.source === 'STRATEGY').slice(-5).reverse(),
  };
}


// ───────────────────────── 주문 폼 계산 ─────────────────────────

export function estimateOrder(input: { accountId: string; code: string; side: Side; type: OrderType; price: number | null; qty: number }): OrderEstimate {
  const acc = ACCOUNTS.find((a) => a.id === input.accountId);
  if (!acc) throw new Error(`unknown account ${input.accountId}`);
  const s = getStock(input.code);
  const unit = input.type === 'LIMIT' && input.price !== null ? input.price : s.price;
  const amount = unit * input.qty;
  const fee = calcFee(amount);
  const tax = calcTax(amount, input.side);
  const total = input.side === 'BUY' ? amount + fee : amount - fee - tax;
  const maxBuyQty = Math.floor((acc.available * 100000) / (unit * (100000 + FEE_RATE_PER_100K)));
  const warnings: string[] = [];
  if (input.qty <= 0) warnings.push('수량은 1 이상이어야 합니다');
  if (input.type === 'LIMIT' && input.price !== null && input.price % tickSizeOf(input.price) !== 0) warnings.push(`호가 단위(${tickSizeOf(input.price)}원)에 맞지 않습니다`);
  if (input.side === 'BUY' && total > acc.available) warnings.push('주문가능금액을 초과합니다');
  if (input.side === 'SELL') {
    const held = POSITIONS.find((p) => p.accountId === input.accountId && p.code === input.code);
    if (!held || held.qty < input.qty) warnings.push('보유 수량을 초과합니다');
  }
  if (input.type === 'LIMIT' && input.price !== null) {
    const dev = Math.abs(pct(input.price - s.price, s.price));
    if (dev >= 5) warnings.push(`현재가 대비 ${dev.toFixed(2)}% 벗어난 가격입니다`);
  }
  const eq = totalEquityOf(input.accountId);
  if (input.side === 'BUY' && pct(amount, eq) >= 20) warnings.push('단일 주문이 총자산의 20% 이상입니다');
  return { amount, fee, tax, total, maxBuyQty, warnings };
}
