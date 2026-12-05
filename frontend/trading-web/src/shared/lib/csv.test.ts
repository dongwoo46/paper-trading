import { afterEach, describe, expect, it, vi } from "vitest"

import { downloadCsv, toCsv, type CsvColumn } from "./csv"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const text = (header: string): CsvColumn => ({ header, kind: "text" })
const number = (header: string): CsvColumn => ({ header, kind: "number" })

describe("toCsv — RFC 4180(AS-08)", () => {
  it("첫 줄은 열 머리, 줄 구분은 CRLF, 끝에도 CRLF 가 붙는다", () => {
    const csv = toCsv([text("종목"), number("수량")], [["005930", "10"]])

    expect(csv).toBe("종목,수량\r\n005930,10\r\n")
  })

  it("행이 없으면 열 머리 한 줄만 낸다", () => {
    expect(toCsv([text("종목")], [])).toBe("종목\r\n")
  })

  it("쉼표·따옴표·줄바꿈이 든 칸은 큰따옴표로 감싸고 안의 큰따옴표는 두 번 쓴다", () => {
    const csv = toCsv(
      [text("a"), text("b"), text("c")],
      [['한,국', 'say "hi"', "줄\n바꿈"]]
    )

    expect(csv).toBe('a,b,c\r\n"한,국","say ""hi""","줄\n바꿈"\r\n')
  })

  it("캐리지 리턴이 든 칸도 감싼다", () => {
    expect(toCsv([text("a")], [["x\ry"]])).toBe('a\r\n"x\ry"\r\n')
  })

  it("열 머리에 쉼표가 있어도 같은 규칙으로 감싼다", () => {
    expect(toCsv([text("가격, 원")], [])).toBe('"가격, 원"\r\n')
  })

  it("숫자 칸은 원문 문자열 그대로다(반올림·지수 변환·자리 구분 없음)", () => {
    const csv = toCsv(
      [number("수량"), number("금액")],
      [["12345678901234567890.12", "0.00000001"], ["-5.0000", ""]]
    )

    expect(csv).toBe("수량,금액\r\n12345678901234567890.12,0.00000001\r\n-5.0000,\r\n")
  })

  it.each(["=SUM(A1)", "+1", "-1+2", "@cmd", "\tx", "\rx"])(
    "텍스트 칸이 수식 시작 문자로 시작하면(%j) 앞에 작은따옴표를 붙인다",
    (value) => {
      const [, row] = toCsv([text("종목")], [[value]]).split("\r\n")

      expect(row.replace(/^"/, "").startsWith("'")).toBe(true)
      expect(row).toContain(value.replace(/"/g, '""'))
    }
  )

  it("숫자 칸의 «-» 시작(음수)은 그대로 둔다", () => {
    expect(toCsv([number("손익")], [["-1234.5"]])).toBe("손익\r\n-1234.5\r\n")
  })

  it("수식 시작이 아닌 텍스트는 건드리지 않는다", () => {
    expect(toCsv([text("종목")], [["A=B"]])).toBe("종목\r\nA=B\r\n")
  })

  it("열 개수와 다른 행은 거부한다(칸이 밀려 다른 열에 들어가지 않게)", () => {
    expect(() => toCsv([text("a"), text("b")], [["1"]])).toThrow()
  })
})

describe("downloadCsv — 엑셀 한글용 UTF-8 BOM 과 파일 이름", () => {
  function stubBrowserDownload() {
    const blobs: Blob[] = []
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob)
      return "blob:fake"
    })
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }))
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href })
    })
    return { blobs, clicked, revokeObjectURL }
  }

  it("BOM 3바이트 + 본문 UTF-8 로 파일을 만들어 한 번 내려받게 한다", async () => {
    const { blobs, clicked, revokeObjectURL } = stubBrowserDownload()

    downloadCsv("orders.csv", "종목\r\n005930\r\n")

    expect(blobs).toHaveLength(1)
    expect(blobs[0].type).toBe("text/csv;charset=utf-8")
    const bytes = new Uint8Array(await blobs[0].arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes.slice(3))).toBe("종목\r\n005930\r\n")
    expect(clicked).toEqual([{ download: "orders.csv", href: "blob:fake" }])
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:fake")
  })

  it("내려받은 뒤 문서에 임시 링크를 남기지 않는다", () => {
    stubBrowserDownload()

    downloadCsv("orders.csv", "a\r\n")

    expect(document.querySelectorAll("a[download]")).toHaveLength(0)
  })
})
