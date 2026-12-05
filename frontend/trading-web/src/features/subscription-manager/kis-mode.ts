/** 서버 카탈로그 조회의 기본 모드이자 이 화면의 시작 모드(KIS 모의) */
export const DEFAULT_KIS_MODE = "paper"

/**
 * KIS 구독 관리 모드: 고른 값이 서버 목록에 있으면 그 값, 아니면 paper 가 있으면 paper, 없으면 있는 첫 모드.
 * 서버가 모드를 이름순(live, paper)으로 줘서 첫 모드를 그대로 쓰면 실계좌 live 로 시작하고,
 * 목록이 오기 전(빈 목록)에도 paper 로 시작해 목록이 도착해도 틀의 키가 바뀌지 않음
 */
export function resolveKisMode(modes: readonly string[], chosen: string | null): string {
  if (chosen !== null && modes.includes(chosen)) return chosen
  if (modes.length === 0 || modes.includes(DEFAULT_KIS_MODE)) return DEFAULT_KIS_MODE
  return modes[0]
}
