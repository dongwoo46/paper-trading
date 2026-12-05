import { vi } from "vitest"

export type FakeResponse = { ok: boolean; status: number; text: () => Promise<string> }

export const jsonResponse = (body: string, status = 200): FakeResponse => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => body,
})

export type RouteHandler = (url: string, init?: RequestInit) => FakeResponse | Promise<FakeResponse>

const pathOf = (url: string) => url.split("?")[0]

/** 경로별 응답을 정해 fetch 를 대체한다(쿼리 문자열 제외). 정하지 않은 경로는 시험이 실패하도록 던진다. */
export function stubFetchRoutes(routes: Record<string, RouteHandler | string>) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String(input)
    const route = routes[pathOf(url)]
    if (route === undefined) throw new Error(`정하지 않은 경로 호출: ${url}`)
    return typeof route === "string" ? jsonResponse(route) : route(url, init)
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

/** 해결 시점을 시험이 정하는 보류 응답 */
export function deferredResponse() {
  let resolve!: (response: FakeResponse) => void
  const promise = new Promise<FakeResponse>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
