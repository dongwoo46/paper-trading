// 시크릿 모드·정책으로 막힌 저장소(SecurityError)와 용량 초과는 «값이 새로고침 때 사라짐» 으로만 낮추고 그 밖의 예외는 그대로 던짐
const isStorageUnavailable = (error: unknown): boolean =>
  error instanceof DOMException &&
  (error.name === "SecurityError" || error.name === "QuotaExceededError")

// 속성 접근 자체가 SecurityError 일 수 있고, 일부 환경은 localStorage 가 null
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch (error) {
    if (!isStorageUnavailable(error)) throw error
    return null
  }
}

export function readStorage(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null
  } catch (error) {
    if (!isStorageUnavailable(error)) throw error
    return null
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    storage()?.setItem(key, value)
  } catch (error) {
    if (!isStorageUnavailable(error)) throw error
  }
}
