export const EXECUTION_STREAM_URL = "/api/v1/executions/stream"

export type StreamStatus = "connecting" | "open" | "reconnecting" | "disconnected"

export type EventSourceLike = {
  addEventListener(type: string, listener: (event: Event | MessageEvent) => void): void
  close(): void
}

export type ExecutionStreamOptions = {
  createSource: (url: string) => EventSourceLike
  onStatus: (status: StreamStatus) => void
  onExecutionData: (data: string) => void
}

// AS-05: 서버 emitter 제한(300초)마다 끊기므로 오류 뒤 5초 안에 다시 열리면 끊김으로 보지 않음
const GRACE_MS = 5000
// 오류 뒤 직접 다시 만들기까지의 간격, 브라우저 기본 재연결 지연(Firefox 5초)에 기대면 유예와 겹쳐 «끊김» 이 깜빡임(T5)
const RETRY_MS = 3000

type Timer = ReturnType<typeof setTimeout> | null

class ExecutionStreamConnection {
  private readonly options: ExecutionStreamOptions
  private source: EventSourceLike | null = null
  private graceTimer: Timer = null
  private retryTimer: Timer = null
  private status: StreamStatus = "connecting"

  constructor(options: ExecutionStreamOptions) {
    this.options = options
  }

  start(): void {
    this.options.onStatus(this.status)
    this.open()
  }

  stop(): void {
    this.clearGrace()
    if (this.retryTimer !== null) clearTimeout(this.retryTimer)
    this.retryTimer = null
    this.source?.close()
  }

  private open(): void {
    const next = this.options.createSource(EXECUTION_STREAM_URL)
    next.addEventListener("open", () => this.handleOpen())
    next.addEventListener("error", () => this.handleError())
    next.addEventListener("execution", (event) => {
      this.options.onExecutionData(String((event as MessageEvent).data))
    })
    this.source = next
  }

  private setStatus(next: StreamStatus): void {
    if (next === this.status) return
    this.status = next
    this.options.onStatus(next)
  }

  private clearGrace(): void {
    if (this.graceTimer !== null) clearTimeout(this.graceTimer)
    this.graceTimer = null
  }

  private startGrace(): void {
    if (this.graceTimer !== null) return
    this.graceTimer = setTimeout(() => {
      this.graceTimer = null
      this.setStatus("disconnected")
    }, GRACE_MS)
  }

  private handleOpen(): void {
    this.clearGrace()
    this.setStatus("open")
  }

  // 브라우저 자체 재연결(CONNECTING)·포기(CLOSED) 어느 쪽이든 닫고 직접 재연결, 재시도는 중단 전까지 계속
  private handleError(): void {
    if (this.status !== "disconnected") this.setStatus("reconnecting")
    this.startGrace()
    this.source?.close()
    if (this.retryTimer !== null) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      this.open()
    }, RETRY_MS)
  }
}

/** 체결 SSE 연결 수명 관리(EDGE-02), 돌려주는 함수가 연결과 예약 작업을 모두 거둠 */
export function connectExecutionStream(options: ExecutionStreamOptions): () => void {
  const connection = new ExecutionStreamConnection(options)
  connection.start()
  return () => connection.stop()
}
