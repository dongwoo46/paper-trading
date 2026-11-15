type Listener = (event: Event | MessageEvent) => void

// EventSource 대역, 시험이 emit 으로 이벤트를 밀어 넣고 readyState 를 정함
export class FakeEventSource {
  static instances: FakeEventSource[] = []

  readonly url: string
  readyState = 0
  closed = false
  private readonly listeners = new Map<string, Listener[]>()

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  static reset(): void {
    FakeEventSource.instances = []
  }

  static get latest(): FakeEventSource {
    return FakeEventSource.instances[FakeEventSource.instances.length - 1]
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((item) => item !== listener)
    )
  }

  close(): void {
    this.closed = true
    this.readyState = 2
  }

  emit(type: string, data?: string): void {
    const event = data === undefined ? new Event(type) : new MessageEvent(type, { data })
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }

  /** 연결 성공 */
  open(): void {
    this.readyState = 1
    this.emit("open")
  }

  /** 네트워크 오류, 브라우저가 스스로 재연결 중(readyState CONNECTING) */
  failRetrying(): void {
    this.readyState = 0
    this.emit("error")
  }

  /** 치명 오류, 브라우저가 재연결을 포기(readyState CLOSED) */
  failClosed(): void {
    this.readyState = 2
    this.emit("error")
  }
}
