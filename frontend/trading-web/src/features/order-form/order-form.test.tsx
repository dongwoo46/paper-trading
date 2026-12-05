import { fireEvent, within } from "@testing-library/dom"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { queryKeys } from "@/shared/api/query-keys"
import {
  ACCOUNT_INACTIVE_LOCAL,
  accountListBody,
  orderItem,
} from "@/test/fixtures/backend-responses"
import { changeText, chooseOption, click, eventually } from "@/test/interact"
import {
  findOrderForm,
  lookUpSymbol,
  ORDERS_ROUTE,
  orderRoutes,
  ordersHandler,
  postCalls,
  postedBodies,
  PRICE_ROUTE,
} from "@/test/order-screen"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type FakeResponse, type RouteHandler } from "@/test/stub-fetch"

import { ORDER_RETRY_DELAY_MS, stopOrderAttempts } from "./order-attempt-store"

let openedClient: Awaited<ReturnType<typeof renderApp>>["queryClient"] | null = null

afterEach(async () => {
  if (openedClient !== null) stopOrderAttempts(openedClient)
  openedClient = null
  vi.useRealTimers()
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

async function openOrderPage(responses: Responses = orderRoutes()) {
  const app = await renderApp({ path: "/orders", responses })
  openedClient = app.queryClient
  const main = within(app.view.getByRole("main"))
  const form = await findOrderForm(main)
  return { ...app, main, form }
}

type Fill = { side?: "매수" | "매도"; type?: "LIMIT" | "MARKET"; price?: string; quantity?: string }

async function fillForm(form: ReturnType<typeof within>, { side, type, price, quantity }: Fill) {
  if (side !== undefined) await click(form.getByRole("radio", { name: side }))
  if (type !== undefined) await chooseOption(form.getByLabelText("주문 유형") as HTMLSelectElement, type)
  if (price !== undefined) await changeText(form.getByLabelText("가격"), price)
  if (quantity !== undefined) await changeText(form.getByLabelText("수량"), quantity)
}

const dialogOf = (body: ReturnType<typeof within>) => within(body.getByRole("alertdialog"))

/** «주문 확인» → 확인 대화상자 */
async function openConfirm(app: Awaited<ReturnType<typeof openOrderPage>>) {
  await click(app.form.getByRole("button", { name: "주문 확인" }))
  await eventually(() => app.body.getByRole("alertdialog"))
  return dialogOf(app.body)
}

async function placeFilledOrder(app: Awaited<ReturnType<typeof openOrderPage>>, fill: Fill = {}) {
  await fillForm(app.form, { price: "71000.5", quantity: "10", ...fill })
  const dialog = await openConfirm(app)
  await click(dialog.getByRole("button", { name: "주문 접수" }))
}

describe("주문 폼 구성(v3 §6-2·§6-3·§6-5)", () => {
  it("«주문 출처: 수동» 배지를 보인다", async () => {
    const { form } = await openOrderPage()

    expect(form.getByText("주문 출처: 수동", { selector: "[data-slot='badge']" })).toBeTruthy()
  })

  it("종목을 조회하기 전에는 폼이 비활성이고 이유를 보인다, 조회하면 활성이 된다", async () => {
    const { main, form } = await openOrderPage()

    expect(form.getByText("종목을 먼저 조회하세요")).toBeTruthy()
    expect((form.getByRole("button", { name: "주문 확인" }) as HTMLButtonElement).disabled).toBe(true)
    expect((form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(true)

    await lookUpSymbol(main)

    await eventually(() => expect(form.queryByText("종목을 먼저 조회하세요")).toBeNull())
    expect((form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(false)
    expect((form.getByRole("button", { name: "주문 확인" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("비활성 계좌는 폼 전체가 비활성이고 사유를 보인다(EDGE-04)", async () => {
    const { main, form, fetchMock } = await openOrderPage({
      ...orderRoutes(),
      "/api/v1/accounts": accountListBody(ACCOUNT_INACTIVE_LOCAL),
      "/api/v1/accounts/5/orders": ordersHandler(),
    })
    await lookUpSymbol(main)
    await eventually(() => main.getByText("현재가"))

    expect(form.getByText("비활성 계좌라 주문할 수 없습니다")).toBeTruthy()
    for (const label of ["수량", "가격", "주문 유형", "주문 조건"]) {
      expect((form.getByLabelText(label) as HTMLInputElement).disabled, label).toBe(true)
    }
    expect((form.getByRole("radio", { name: "매수" }) as HTMLInputElement).disabled).toBe(true)
    expect((form.getByRole("button", { name: "주문 확인" }) as HTMLButtonElement).disabled).toBe(true)
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it("현재가가 없으면 시장가를 고를 수 없고 사유를 보인다(EDGE-06)", async () => {
    const { main, form } = await openOrderPage(
      orderRoutes({
        [PRICE_ROUTE]: () => jsonResponse('{"status":404,"error":"Not Found","message":"snapshot"}', 404),
      })
    )
    await lookUpSymbol(main)

    await eventually(() => form.getByText("현재가가 없어 시장가 주문을 낼 수 없습니다"))
    expect((form.getByRole("option", { name: "시장가" }) as HTMLOptionElement).disabled).toBe(true)
    expect((form.getByRole("option", { name: "지정가" }) as HTMLOptionElement).disabled).toBe(false)
  })

  it("현재가가 있으면 시장가를 고를 수 있고 시장가는 가격 칸이 없다", async () => {
    const { main, form } = await openOrderPage()
    await lookUpSymbol(main)
    await eventually(() => expect((form.getByRole("option", { name: "시장가" }) as HTMLOptionElement).disabled).toBe(false))

    await chooseOption(form.getByLabelText("주문 유형") as HTMLSelectElement, "MARKET")

    expect(form.queryByLabelText("가격")).toBeNull()
  })

  it("정정·메모·호가단위 버튼·빠른 비율·예상 금액·리스크 경고는 만들지 않는다(§11 API 대기)", async () => {
    const { main, form } = await openOrderPage()
    await lookUpSymbol(main)

    for (const text of [/정정/, /메모/, /±1틱/, /10%|25%|50%|100%/, /예상/, /수수료/, /거래세/, /홀드될/, /리스크/, /경고/, /전략/]) {
      expect(main.queryByText(text), String(text)).toBeNull()
    }
    expect(form.queryByLabelText(/메모/)).toBeNull()
  })
})

describe("확인 단계(RULE-07·§6 5행)", () => {
  it("확인 없이는 요청이 0건이고, 확인 대화상자에 주문 요약과 안내 문구를 보인다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000.5", quantity: "10" })

    const dialog = await openConfirm(app)

    expect(postCalls(app.fetchMock)).toHaveLength(0)
    for (const text of ["005930", "KOSPI", "매수", "지정가", "DAY", "10", "71,000.5", "체결 금액은 체결 후 확정됩니다"]) {
      expect(dialog.getByText(text), text).toBeTruthy()
    }
    expect(dialog.queryByText("잠길 수량")).toBeNull()
  })

  it("매도 확인 요약에는 입력 수량이 «잠길 수량» 으로 붙는다(v3 §6-4)", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { side: "매도", price: "71000", quantity: "3.5" })

    const dialog = await openConfirm(app)

    expect(within(dialog.getByRole("group", { name: "잠길 수량" })).getByText("3.5")).toBeTruthy()
  })

  it("«돌아가기» 로 닫으면 요청 없이 입력이 남는다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000", quantity: "10" })
    const dialog = await openConfirm(app)

    await click(dialog.getByRole("button", { name: "돌아가기" }))

    await eventually(() => expect(app.body.queryByRole("alertdialog")).toBeNull())
    expect(postCalls(app.fetchMock)).toHaveLength(0)
    expect((app.form.getByLabelText("수량") as HTMLInputElement).value).toBe("10")
  })

  it("검증에 걸리면 대화상자 없이 입력 칸 옆에 오류를 보이고 요청하지 않는다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)

    await click(app.form.getByRole("button", { name: "주문 확인" }))

    expect(app.form.getByText("0보다 큰 수량을 입력하세요")).toBeTruthy()
    expect(app.form.getByText("0보다 큰 가격을 입력하세요")).toBeTruthy()
    expect(app.body.queryByRole("alertdialog")).toBeNull()
    expect(postCalls(app.fetchMock)).toHaveLength(0)
  })

  it("지수·음수 같은 형식은 받지 않는다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000", quantity: "1e3" })

    await click(app.form.getByRole("button", { name: "주문 확인" }))

    expect(app.form.getByText("0보다 큰 수량을 입력하세요")).toBeTruthy()
    expect(postCalls(app.fetchMock)).toHaveLength(0)
  })
})

describe("주문 전송·멱등키(RULE-04·EDGE-01)", () => {
  it("«주문 접수» 로 POST 한 건, 수량·가격은 문자열이고 멱등키가 붙는다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)

    await placeFilledOrder(app)

    await eventually(() => expect(postCalls(app.fetchMock)).toHaveLength(1))
    expect(String(postCalls(app.fetchMock)[0][0])).toBe(ORDERS_ROUTE)
    const [body] = postedBodies(app.fetchMock)
    expect(body).toMatchObject({
      ticker: "005930",
      marketType: "KOSPI",
      orderType: "LIMIT",
      orderSide: "BUY",
      orderCondition: "DAY",
      quantity: "10",
      limitPrice: "71000.5",
    })
    expect(typeof body.idempotencyKey).toBe("string")
    expect((body.idempotencyKey as string).length).toBeGreaterThan(0)
  })

  it("제출 중에는 버튼이 비활성이고 연타해도 POST 는 한 건이다", async () => {
    const pending = deferredResponse()
    const app = await openOrderPage(
      orderRoutes({ [ORDERS_ROUTE]: ordersHandler({ onPost: () => pending.promise }) })
    )
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000", quantity: "10" })
    const dialog = await openConfirm(app)

    const accept = dialog.getByRole("button", { name: "주문 접수" }) as HTMLButtonElement
    await click(accept)
    await eventually(() => dialog.getByRole("button", { name: "접수 중…" }))
    await click(dialog.getByRole("button", { name: "접수 중…" }))
    await click(accept)

    expect(postCalls(app.fetchMock)).toHaveLength(1)
    expect((dialog.getByRole("button", { name: "접수 중…" }) as HTMLButtonElement).disabled).toBe(true)

    pending.resolve(jsonResponse(orderItem({ orderId: "21" }), 201))
    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
  })

  it("명확한 거절(4xx)이면 «실패» 오류와 «다시 시도» 를 보이고, 다시 시도하면 같은 멱등키로 보낸다(EDGE-01)", async () => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => {
            posts += 1
            return posts === 1
              ? jsonResponse('{"status":400,"code":"X","message":"거절"}', 400)
              : jsonResponse(orderItem({ orderId: "21" }), 201)
          },
        }),
      })
    )
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)
    await eventually(() => app.form.getByRole("alert"))
    await eventually(() => expect(app.body.queryByRole("alertdialog")).toBeNull())

    await click(app.form.getByRole("button", { name: "다시 시도" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    await click(dialogOf(app.body).getByRole("button", { name: "주문 접수" }))

    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
    const [first, second] = postedBodies(app.fetchMock)
    expect(second.idempotencyKey).toBe(first.idempotencyKey)
  })

  it("거절 뒤 주문 내용을 바꿔 다시 내면 새 멱등키를 쓴다(같은 키면 서버가 먼저 만든 주문을 돌려줌)", async () => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => {
            posts += 1
            return posts === 1
              ? jsonResponse('{"status":400,"code":"X","message":"거절"}', 400)
              : jsonResponse(orderItem({ orderId: "21" }), 201)
          },
        }),
      })
    )
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)
    await eventually(() => app.form.getByRole("alert"))

    await fillForm(app.form, { quantity: "11" })
    const dialog = await openConfirm(app)
    await click(dialog.getByRole("button", { name: "주문 접수" }))

    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
    const [first, second] = postedBodies(app.fetchMock)
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
    expect(second.quantity).toBe("11")
  })

  it("성공하면 폼이 비워지고 성공 문구를 보이며, 다음 주문은 새 멱등키를 쓴다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)
    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
    expect((app.form.getByLabelText("수량") as HTMLInputElement).value).toBe("")

    await placeFilledOrder(app)

    await eventually(() => expect(postCalls(app.fetchMock)).toHaveLength(2))
    const [first, second] = postedBodies(app.fetchMock)
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
  })

  it("«초기화» 는 입력을 비우고, 거절된 주문의 키를 버려 다음 주문은 새 멱등키를 쓴다", async () => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => {
            posts += 1
            return posts === 1
              ? jsonResponse('{"status":400,"code":"X","message":"거절"}', 400)
              : jsonResponse(orderItem({ orderId: "21" }), 201)
          },
        }),
      })
    )
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)
    await eventually(() => app.form.getByRole("alert"))
    await eventually(() => expect(app.body.queryByRole("alertdialog")).toBeNull())

    await click(app.form.getByRole("button", { name: "초기화" }))
    expect((app.form.getByLabelText("수량") as HTMLInputElement).value).toBe("")
    expect(app.form.queryByRole("alert")).toBeNull()
    await placeFilledOrder(app)

    await eventually(() => expect(postCalls(app.fetchMock)).toHaveLength(2))
    const [first, second] = postedBodies(app.fetchMock)
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
  })

  it("성공하면 이 계좌의 미체결·포지션·계좌 상세를 무효화한다", async () => {
    const app = await openOrderPage()
    const invalidate = vi.spyOn(app.queryClient, "invalidateQueries")
    await lookUpSymbol(app.main)

    await placeFilledOrder(app)

    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders(1) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.positions(1) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.accountDetail(1) })
  })

  it("시장가 주문은 limitPrice 없이 보낸다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await eventually(() => expect((app.form.getByRole("option", { name: "시장가" }) as HTMLOptionElement).disabled).toBe(false))
    await fillForm(app.form, { type: "MARKET", quantity: "2" })

    const dialog = await openConfirm(app)
    await click(dialog.getByRole("button", { name: "주문 접수" }))

    await eventually(() => expect(postCalls(app.fetchMock)).toHaveLength(1))
    expect(postedBodies(app.fetchMock)[0]).toMatchObject({ orderType: "MARKET", quantity: "2" })
    expect(postedBodies(app.fetchMock)[0]).not.toHaveProperty("limitPrice")
  })
})

describe("접수 여부를 모를 때(L1) — «접수 확인 중» + 입력 잠금 + 같은 키 자동 재전송", () => {
  type App = Awaited<ReturnType<typeof openOrderPage>>

  const advance = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms)
    })
  const accountSelect = (app: App) =>
    within(app.view.getByRole("banner")).getByRole("combobox", { name: "계좌" }) as HTMLSelectElement
  const switchAccount = async (app: App, id: "1" | "2") => {
    await chooseOption(accountSelect(app), id)
    await advance(50)
    await advance(50)
  }
  const keys = (app: App) => postedBodies(app.fetchMock).map((body) => body.idempotencyKey)
  const withAccountTwo = (onPost: RouteHandler) =>
    orderRoutes({
      [ORDERS_ROUTE]: ordersHandler({ onPost }),
      "/api/v1/accounts/2/orders": ordersHandler(),
    })

  /** 입력·확인 대화상자 열기까지는 실제 시계, 접수를 누르는 순간부터 재전송 타이머를 가짜 시계로 */
  async function acceptOrderUnderFakeClock(app: App) {
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000.5", quantity: "10" })
    const dialog = await openConfirm(app)
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    await click(dialog.getByRole("button", { name: "주문 접수" }))
    await advance(50)
  }

  const expectLockedAsUnconfirmed = (app: App) => {
    expect(app.form.getByText("접수 확인 중")).toBeTruthy()
    expect(app.form.queryByRole("alert")).toBeNull()
    expect(app.form.queryByText("다시 시도")).toBeNull()
    expect(app.body.queryByRole("alertdialog")).toBeNull()
    for (const label of ["수량", "가격", "주문 유형", "주문 조건"]) {
      expect((app.form.getByLabelText(label) as HTMLInputElement).disabled, label).toBe(true)
    }
    for (const name of ["주문 확인", "초기화"]) {
      expect((app.form.getByRole("button", { name }) as HTMLButtonElement).disabled, name).toBe(true)
    }
  }

  it.each([500, 502, 504])("HTTP %i 는 «실패» 가 아니라 «접수 확인 중» 이고, 입력이 잠기며, 같은 키로 다시 보내 접수가 확정된다", async (status) => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => (++posts === 1 ? jsonResponse("", status) : jsonResponse(orderItem({ orderId: "21" }), 201)),
        }),
      })
    )

    await acceptOrderUnderFakeClock(app)

    expectLockedAsUnconfirmed(app)
    expect(postCalls(app.fetchMock)).toHaveLength(1)
    await advance(ORDER_RETRY_DELAY_MS)
    expect(app.form.getByText("주문이 접수되었습니다 (주문 번호 21)")).toBeTruthy()
    expect(new Set(keys(app)).size).toBe(1)
    expect(postCalls(app.fetchMock)).toHaveLength(2)
    expect((app.form.getByLabelText("수량") as HTMLInputElement).value).toBe("")
  })

  it("연결 실패(응답 유실)도 «접수 확인 중» 이고 서버가 기존 주문을 돌려주면 그 주문으로 확정한다", async () => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => {
            if (++posts === 1) throw new TypeError("Failed to fetch")
            return jsonResponse(orderItem({ orderId: "88" }), 200)
          },
        }),
      })
    )

    await acceptOrderUnderFakeClock(app)

    expectLockedAsUnconfirmed(app)
    await advance(ORDER_RETRY_DELAY_MS)
    expect(app.form.getByText("주문이 접수되었습니다 (주문 번호 88)")).toBeTruthy()
    expect(new Set(keys(app)).size).toBe(1)
  })

  it("2xx 응답을 해독하지 못해도 실패가 아니라 «접수 확인 중» 이고, 입력을 고쳐 새 주문을 낼 길이 없다", async () => {
    let posts = 0
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () =>
            ++posts === 1 ? jsonResponse('{"orderId":"깨짐"}', 201) : jsonResponse(orderItem({ orderId: "21" }), 201),
        }),
      })
    )

    await acceptOrderUnderFakeClock(app)

    expectLockedAsUnconfirmed(app)
    await advance(ORDER_RETRY_DELAY_MS)
    expect(app.form.getByText("주문이 접수되었습니다 (주문 번호 21)")).toBeTruthy()
    expect(new Set(keys(app)).size).toBe(1)
  })

  it("서버가 계속 죽어 있으면 «접수 확인 중» 을 유지하고 실패로 단정하지 않으며, 미체결 목록은 그대로 보인다", async () => {
    const app = await openOrderPage(
      orderRoutes({ [ORDERS_ROUTE]: ordersHandler({ onPost: () => jsonResponse("", 503) }) })
    )

    await acceptOrderUnderFakeClock(app)
    for (let round = 0; round < 6; round += 1) await advance(ORDER_RETRY_DELAY_MS)

    expectLockedAsUnconfirmed(app)
    expect(postCalls(app.fetchMock).length).toBeGreaterThan(5)
    expect(new Set(keys(app)).size).toBe(1)
    expect(app.main.getByRole("region", { name: "미체결 주문" })).toBeTruthy()
  })

  it("접수 확인 중에 계좌를 갔다 와도 입력은 잠겨 있고, 재전송은 같은 키이며 새 키는 나가지 않는다", async () => {
    let posts = 0
    const app = await openOrderPage(
      withAccountTwo(() =>
        ++posts === 1 ? jsonResponse("", 504) : jsonResponse(orderItem({ orderId: "21" }), 201)
      )
    )
    await acceptOrderUnderFakeClock(app)

    await switchAccount(app, "2")
    await switchAccount(app, "1")

    const form = within(app.main.getByRole("region", { name: "주문 폼" }))
    expect(form.getByText("접수 확인 중")).toBeTruthy()
    expect((form.getByRole("button", { name: "주문 확인" }) as HTMLButtonElement).disabled).toBe(true)
    await advance(ORDER_RETRY_DELAY_MS)
    expect(form.getByText("주문이 접수되었습니다 (주문 번호 21)")).toBeTruthy()
    expect(new Set(keys(app)).size).toBe(1)
  })

  it("응답이 유실된 뒤 계좌를 갔다 와도 같은 주문을 새 키로 다시 낼 수 없다(QA F2-A)", async () => {
    let posts = 0
    const app = await openOrderPage(
      withAccountTwo(() => {
        if (++posts === 1) throw new TypeError("Failed to fetch")
        return jsonResponse(orderItem({ orderId: "21" }), 201)
      })
    )
    await acceptOrderUnderFakeClock(app)
    await switchAccount(app, "2")
    await switchAccount(app, "1")

    const form = within(app.main.getByRole("region", { name: "주문 폼" }))
    expect(form.getByText("접수 확인 중")).toBeTruthy()
    expect((form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(true)
    await advance(ORDER_RETRY_DELAY_MS)

    expect(postCalls(app.fetchMock)).toHaveLength(2)
    expect(new Set(keys(app)).size).toBe(1)
  })

  it("제출 중 Esc 로는 대화상자가 닫히지 않는다(진행 여부는 화면이 아닌 저장소가 판단, QA F2-B)", async () => {
    const pending = deferredResponse()
    const app = await openOrderPage(withAccountTwo(() => pending.promise))
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000.5", quantity: "10" })
    const dialog = await openConfirm(app)

    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "주문 접수" }))
      fireEvent.keyDown(app.body.getByRole("alertdialog"), { key: "Escape" })
    })

    expect(app.body.queryByRole("alertdialog")).not.toBeNull()
    expect(postCalls(app.fetchMock)).toHaveLength(1)
    pending.resolve(jsonResponse(orderItem({ orderId: "21" }), 201))
    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
  })

  it("같은 tick 안의 접수 연타도 POST 는 한 건이다(L8)", async () => {
    const pending = deferredResponse()
    const app = await openOrderPage(orderRoutes({ [ORDERS_ROUTE]: ordersHandler({ onPost: () => pending.promise }) }))
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000", quantity: "10" })
    const accept = (await openConfirm(app)).getByRole("button", { name: "주문 접수" })

    await act(async () => {
      fireEvent.click(accept)
      fireEvent.click(accept)
      fireEvent.click(accept)
    })

    expect(postCalls(app.fetchMock)).toHaveLength(1)
    pending.resolve(jsonResponse(orderItem({ orderId: "21" }), 201))
    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
  })

  it("명확한 거절(400)은 입력을 잠그지 않고 «접수 확인 중» 도 아니다", async () => {
    const app = await openOrderPage(
      orderRoutes({
        [ORDERS_ROUTE]: ordersHandler({
          onPost: () => jsonResponse('{"status":400,"code":"X","message":"거절"}', 400),
        }),
      })
    )
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)

    await eventually(() => app.form.getByRole("alert"))

    expect(app.form.queryByText("접수 확인 중")).toBeNull()
    expect((app.form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(false)
    expect((app.form.getByRole("button", { name: "주문 확인" }) as HTMLButtonElement).disabled).toBe(false)
    expect((app.form.getByRole("button", { name: "초기화" }) as HTMLButtonElement).disabled).toBe(false)
  })

  describe("모름 뒤 재전송이 4xx 를 받을 때(R2-01) — 거절로 확정하지 않고 «접수 여부 확인 필요»", () => {
    const FAILURE_400 = () => jsonResponse('{"status":400,"code":"X","message":"거절"}', 400)
    const CREATED_21 = () => jsonResponse(orderItem({ orderId: "21" }), 201)
    const UNREADABLE = () => jsonResponse('{"orderId":"깨짐"}', 201)

    /** 호출 순서대로 응답, 다 쓰면 마지막 응답을 반복 */
    const scripted = (...responses: Array<() => FakeResponse>): RouteHandler => {
      let calls = 0
      return () => responses[Math.min(calls++, responses.length - 1)]()
    }
    const openWith = (...responses: Array<() => FakeResponse>) =>
      openOrderPage(orderRoutes({ [ORDERS_ROUTE]: ordersHandler({ onPost: scripted(...responses) }) }))
    const retries = async (times: number) => {
      for (let round = 0; round < times; round += 1) await advance(ORDER_RETRY_DELAY_MS)
    }
    const expectLockedAsNeedsCheck = (app: App) => {
      expect(app.form.getByText("접수 여부 확인 필요")).toBeTruthy()
      expect(app.form.queryByText("접수 확인 중")).toBeNull()
      expect(app.form.queryByRole("alert")).toBeNull()
      expect(app.body.queryByRole("alertdialog")).toBeNull()
      for (const label of ["수량", "가격", "주문 유형", "주문 조건"]) {
        expect((app.form.getByLabelText(label) as HTMLInputElement).disabled, label).toBe(true)
      }
      for (const name of ["주문 확인", "초기화"]) {
        expect((app.form.getByRole("button", { name }) as HTMLButtonElement).disabled, name).toBe(true)
      }
    }

    it("모름(500) 뒤 재전송이 400 을 받아도 «실패» 가 아니라 «접수 확인 중» 이고, 입력은 잠기며 새 키는 0개다", async () => {
      const app = await openWith(() => jsonResponse("", 500), FAILURE_400)

      await acceptOrderUnderFakeClock(app)
      await retries(1)

      expectLockedAsUnconfirmed(app)
      expect(postCalls(app.fetchMock)).toHaveLength(2)
      expect(new Set(keys(app)).size).toBe(1)
    })

    it("모름 뒤 4xx 가 3번 이어지면 «접수 여부 확인 필요» 로 바뀌고, 입력은 잠긴 채 미체결 목록 확인을 안내하며 키는 하나뿐이다", async () => {
      const app = await openWith(() => jsonResponse("", 500), FAILURE_400)

      await acceptOrderUnderFakeClock(app)
      await retries(3)

      expectLockedAsNeedsCheck(app)
      expect(app.form.getByText(/미체결 주문에서 확인/)).toBeTruthy()
      expect(app.form.getByRole("button", { name: "새 주문 작성" })).toBeTruthy()
      expect(new Set(keys(app)).size).toBe(1)
    })

    it("«확인 필요» 중 서버가 2xx 를 주면 그 주문으로 확정한다", async () => {
      const app = await openWith(() => jsonResponse("", 500), FAILURE_400, FAILURE_400, FAILURE_400, CREATED_21)

      await acceptOrderUnderFakeClock(app)
      await retries(3)
      expectLockedAsNeedsCheck(app)
      await retries(1)

      expect(app.form.getByText("주문이 접수되었습니다 (주문 번호 21)")).toBeTruthy()
      expect(app.form.queryByText("접수 여부 확인 필요")).toBeNull()
      expect(new Set(keys(app)).size).toBe(1)
    })

    it("2xx 해독 실패가 3번 이어지면 같은 «접수 여부 확인 필요» 가 된다", async () => {
      const app = await openWith(UNREADABLE)

      await acceptOrderUnderFakeClock(app)
      expectLockedAsUnconfirmed(app)
      await retries(2)

      expectLockedAsNeedsCheck(app)
      expect(new Set(keys(app)).size).toBe(1)
    })

    it("«새 주문 작성» 은 경고를 거친 뒤에만 시도를 버리고(잠금·키 유지), 거친 뒤 폼이 비워져 다음 주문은 새 키 하나를 쓴다", async () => {
      const app = await openWith(() => jsonResponse("", 500), FAILURE_400, FAILURE_400, FAILURE_400, CREATED_21)
      await acceptOrderUnderFakeClock(app)
      await retries(3)

      await click(app.form.getByRole("button", { name: "새 주문 작성" }))

      expect(app.form.getByText(/이전 주문이 접수됐을 수 있습니다/)).toBeTruthy()
      expectLockedAsNeedsCheck(app)
      expect(postCalls(app.fetchMock)).toHaveLength(4)

      await click(app.form.getByRole("button", { name: "그래도 새 주문 작성" }))
      vi.useRealTimers()

      expect(app.form.queryByText("접수 여부 확인 필요")).toBeNull()
      expect((app.form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(false)
      expect((app.form.getByLabelText("수량") as HTMLInputElement).value).toBe("")
      await placeFilledOrder(app)
      await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))
      expect(postCalls(app.fetchMock)).toHaveLength(5)
      expect(new Set(keys(app)).size).toBe(2)
    })

    it("경고에서 «취소» 하면 «확인 필요» 가 그대로이고 새 키는 0개다", async () => {
      const app = await openWith(() => jsonResponse("", 500), FAILURE_400)
      await acceptOrderUnderFakeClock(app)
      await retries(3)
      await click(app.form.getByRole("button", { name: "새 주문 작성" }))

      await click(app.form.getByRole("button", { name: "취소" }))

      expectLockedAsNeedsCheck(app)
      expect(app.form.queryByText(/이전 주문이 접수됐을 수 있습니다/)).toBeNull()
      expect(new Set(keys(app)).size).toBe(1)
    })

    it("«확인 필요» 중 계좌를 갔다 와도 상태·잠금·키가 유지된다", async () => {
      const app = await openOrderPage(
        withAccountTwo(scripted(() => jsonResponse("", 500), FAILURE_400))
      )
      await acceptOrderUnderFakeClock(app)
      await retries(3)

      await switchAccount(app, "2")
      await switchAccount(app, "1")

      expectLockedAsNeedsCheck({ ...app, form: within(app.main.getByRole("region", { name: "주문 폼" })) })
      expect(new Set(keys(app)).size).toBe(1)
    })
  })

  it("확정된 주문의 성공 문구는 계좌를 갔다 오면 사라지고, 다음 주문은 새 키를 쓴다", async () => {
    const app = await openOrderPage(withAccountTwo(() => jsonResponse(orderItem({ orderId: "21" }), 201)))
    await lookUpSymbol(app.main)
    await placeFilledOrder(app)
    await eventually(() => app.form.getByText("주문이 접수되었습니다 (주문 번호 21)"))

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    await switchAccount(app, "2")
    await switchAccount(app, "1")

    expect(app.main.queryByText(/주문이 접수되었습니다/)).toBeNull()
  })
})

describe("자릿수 상한(L9)", () => {
  it("수량 소수 9자리·가격 소수 5자리는 입력 오류로 막고 대화상자·요청이 없다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000.12345", quantity: "1.123456789" })

    await click(app.form.getByRole("button", { name: "주문 확인" }))

    expect(app.form.getByText("수량은 소수 8자리까지 입력할 수 있습니다")).toBeTruthy()
    expect(app.form.getByText("가격은 소수 4자리까지 입력할 수 있습니다")).toBeTruthy()
    expect(app.body.queryByRole("alertdialog")).toBeNull()
    expect(postCalls(app.fetchMock)).toHaveLength(0)
  })

  it("국내 소수 수량(0.5)과 가격 소수 4자리는 그대로 받는다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await fillForm(app.form, { price: "71000.1234", quantity: "0.5" })

    const dialog = await openConfirm(app)

    expect(dialog.getByText("0.5")).toBeTruthy()
  })
})

describe("주문 가능 한도(L15) — 서버 값만 보임", () => {
  it("가용 예수금을 계좌 상세의 서버 값 그대로 보인다(화면 계산 없음)", async () => {
    const app = await openOrderPage()

    await eventually(() => within(app.form.getByRole("group", { name: "가용 예수금" })).getByText("900,000.5원"))
  })

  it("매수에서는 매도 주문가능수량을 숨기고, 매도로 바꾸면 선택 종목 포지션의 서버 orderableQuantity 를 보인다", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await eventually(() => app.form.getByRole("group", { name: "가용 예수금" }))
    expect(app.form.queryByRole("group", { name: "매도 주문가능수량" })).toBeNull()

    await click(app.form.getByRole("radio", { name: "매도" }))

    await eventually(() => within(app.form.getByRole("group", { name: "매도 주문가능수량" })).getByText("7"))
  })

  it("보유하지 않은 종목의 매도 주문가능수량은 «-» 이다(0 으로 추정하지 않음)", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main, "000660")
    await click(app.form.getByRole("radio", { name: "매도" }))

    await eventually(() => within(app.form.getByRole("group", { name: "매도 주문가능수량" })).getByText("-"))
  })

  it("한도 조회가 실패하면 값 자리에 «불러오지 못했습니다» 를 보인다(0·빈 값으로 숨기지 않음)", async () => {
    const app = await openOrderPage(
      orderRoutes({ "/api/v1/accounts/1": () => jsonResponse('{"status":500,"code":"X","message":"실패"}', 500) })
    )

    await eventually(() =>
      within(app.form.getByRole("group", { name: "가용 예수금" })).getByText("불러오지 못했습니다")
    )
  })

  it("주문 성공 뒤 한도를 다시 받는다(계좌 상세·포지션 무효화)", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await eventually(() => app.form.getByRole("group", { name: "가용 예수금" }))
    const detailCalls = () => app.fetchMock.mock.calls.filter(([url]) => String(url) === "/api/v1/accounts/1").length
    const before = detailCalls()

    await placeFilledOrder(app)

    await eventually(() => expect(detailCalls()).toBeGreaterThan(before))
  })
})
