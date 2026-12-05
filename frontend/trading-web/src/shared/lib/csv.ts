export type CsvColumn = {
  header: string
  /** «number» 는 서버 숫자 문자열 그대로(음수 «-» 를 수식으로 보지 않음), «text» 는 수식 시작 문자를 막음 */
  kind: "text" | "number"
}

const LINE_BREAK = "\r\n"
const BOM = "﻿"
// AS-08 의 «=»·«+»·«@» 에 CSV 주입 방어 관례(OWASP)의 «-»·탭·CR 을 더함, 텍스트 칸에만 적용
const FORMULA_START = /^[=+\-@\t\r]/

const protectFormula = (value: string): string => (FORMULA_START.test(value) ? `'${value}` : value)

/** RFC 4180: 쉼표·큰따옴표·줄바꿈이 든 칸은 큰따옴표로 감싸고 안의 큰따옴표는 두 번 */
const quote = (value: string): string => (/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)

/** 열 머리 + 행들을 CSV 본문으로(끝 줄바꿈 포함, BOM 은 내려받을 때 붙임) */
export function toCsv(columns: readonly CsvColumn[], rows: readonly (readonly string[])[]): string {
  const lines = [
    columns.map((column) => quote(column.header)),
    ...rows.map((row) => {
      if (row.length !== columns.length) throw new Error("CSV 행의 칸 수가 열 수와 다릅니다.")
      return row.map((value, index) => quote(columns[index].kind === "text" ? protectFormula(value) : value))
    }),
  ]
  return lines.map((cells) => `${cells.join(",")}${LINE_BREAK}`).join("")
}

/** 브라우저 파일 내려받기, 엑셀이 한글을 깨뜨리지 않게 UTF-8 BOM 을 붙임 */
export function downloadCsv(fileName: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([BOM, csv], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
