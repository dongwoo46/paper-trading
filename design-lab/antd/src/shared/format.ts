/**
 * 공통 포맷 함수. 색은 정하지 않고 방향(tone)만 반환한다.
 * 금액은 원화 정수(number)로만 다룬다. 비율은 퍼센트 단위 number(예: 1.25 = 1.25%).
 */

export type Tone = 'up' | 'down' | 'flat';

/** 한국식: 상승=up, 하락=down, 0=flat. */
export function tone(value: number): Tone {
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
}

function groupThousands(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 정수 문자열 기반 천 단위 구분. 부동소수점 없이 처리한다. */
export function formatInt(value: number): string {
  const n = Math.round(value);
  const sign = n < 0 ? '-' : '';
  return sign + groupThousands(String(Math.abs(n)));
}

/** 원화: 1,234,567원 */
export function formatKRW(value: number): string {
  return `${formatInt(value)}원`;
}

/** 부호 포함 원화: +1,234원 / -1,234원 / 0원 */
export function formatSignedKRW(value: number): string {
  const n = Math.round(value);
  return `${n > 0 ? '+' : ''}${formatKRW(n)}`;
}

/** 큰 금액 축약: 1.2억, 3,450만 (표 밖 KPI용) */
export function formatKRWCompact(value: number): string {
  const n = Math.round(value);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000_000) return `${sign}${(abs / 1_000_000_000_000).toFixed(2)}조`;
  if (abs >= 100_000_000) return `${sign}${(abs / 100_000_000).toFixed(2)}억`;
  if (abs >= 10_000) return `${sign}${groupThousands(String(Math.floor(abs / 10_000)))}만`;
  return `${sign}${groupThousands(String(abs))}`;
}

/** 수량: 1,234주 (단위 생략 가능) */
export function formatQty(value: number, unit: string = '주'): string {
  return `${formatInt(value)}${unit}`;
}

/** 퍼센트: 12.34% (소수 자리 기본 2) */
export function formatPercent(value: number, digits: number = 2): string {
  return `${value.toFixed(digits)}%`;
}

/** 부호 포함 변화율: +1.25% / -0.40% / 0.00% */
export function formatChangeRate(value: number, digits: number = 2): string {
  const fixed = value.toFixed(digits);
  const isZero = Number(fixed) === 0;
  return `${value > 0 && !isZero ? '+' : ''}${isZero ? (0).toFixed(digits) : fixed}%`;
}

/** 부호 포함 가격 변화: ▲/▼ 없이 +1,200 / -300 / 0 */
export function formatSignedInt(value: number): string {
  const n = Math.round(value);
  return `${n > 0 ? '+' : ''}${formatInt(n)}`;
}

/** 일반 소수 비율값(샤프 등): 1.23 */
export function formatRatio(value: number, digits: number = 2): string {
  return value.toFixed(digits);
}

/** 거래량 축약: 1.2M, 340K */
export function formatVolume(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return formatInt(value);
}

/** 'YYYY-MM-DD HH:mm' 형태 그대로 짧게 */
export function formatDateTime(iso: string): string {
  return iso.replace('T', ' ').slice(0, 16);
}

// ───────── v2: 전략·수집 현황용 ─────────

/** 지연 시간: 84ms / 1.85s */
export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`;
}

/** 경과 시간: 3초 전 / 5분 전 / 2시간 전 */
export function formatAge(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}초 전`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`;
  return `${Math.floor(seconds / 3600)}시간 전`;
}

/** 건수: 1,284건 */
export function formatCount(value: number, unit: string = '건'): string {
  return `${formatInt(value)}${unit}`;
}

/** 초 단위 시각만: 'YYYY-MM-DDTHH:mm:ss' → 'HH:mm:ss' */
export function formatTime(iso: string): string {
  return iso.slice(11, 19);
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: '대기',
  PARTIAL: '부분체결',
  FILLED: '체결',
  CANCELLED: '취소',
  REJECTED: '거부',
};
export const ORDER_SOURCE_LABEL: Record<string, string> = { MANUAL: '수동', STRATEGY: '전략 자동' };
export const SIDE_LABEL: Record<string, string> = { BUY: '매수', SELL: '매도' };
export const APPROVAL_LABEL: Record<string, string> = {
  CANDIDATE: '후보',
  VALIDATING: '검증중',
  PENDING_APPROVAL: '승인대기',
  OPERATING: '운영중',
  INACTIVE: '비활성',
  REJECTED: '반려',
};
export const ENGINE_LABEL: Record<string, string> = {
  RUNNING: '실행 중',
  PAUSED: '일시정지',
  STOPPED: '중지',
  NOT_DEPLOYED: '미배포',
};
export const CREATOR_LABEL: Record<string, string> = { LLM: 'LLM', USER: '사용자' };
export const CONN_LABEL: Record<string, string> = { CONNECTED: '연결됨', DEGRADED: '지연', DISCONNECTED: '끊김' };
export const SIM_STATUS_LABEL: Record<string, string> = { QUEUED: '대기', RUNNING: '실행 중', DONE: '완료', FAILED: '실패' };
export const VALIDATION_LABEL: Record<string, string> = {
  PASSED: '통과(주문 생성)',
  REJECTED_RISK: '리스크 차단',
  REJECTED_DUPLICATE: '중복 차단',
  REJECTED_NOT_ORDERABLE: '주문 불가',
};

/** 승인 상태·엔진 상태로 주문 가능 여부 문구를 만든다. 운영중+실행 중일 때만 «주문 가능». */
export function orderableLabel(approval: string, engine: string): string {
  if (approval !== 'OPERATING') return '주문 불가(승인 전)';
  if (engine !== 'RUNNING') return '주문 불가(엔진 정지)';
  return '주문 가능';
}
