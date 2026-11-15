import { useState } from "react"

import { formatDecimal } from "@/shared/lib/decimal"
import { SIDE_LABEL } from "@/shared/lib/order-labels"
import { Button } from "@/shared/ui/button"

import type { OrderContent } from "./order-draft"

/** 접수 여부를 모른 채 확인 중인 주문 한 줄 요약 */
export function PendingOrderLine({ content }: { content: OrderContent }) {
  return (
    <p>
      확인 중인 주문: {content.ticker} · {SIDE_LABEL[content.orderSide]} · 수량 {formatDecimal(content.quantity)}
    </p>
  )
}

type NeedsCheckNoticeProps = {
  content: OrderContent
  /** 경고를 본 사람이 직접 고른 뒤에만 호출: 그 시도를 버리고 폼을 비움(다음 제출은 새 키) */
  onStartNew: () => void
}

/**
 * 모름 뒤 재전송이 풀리지 않은 «접수 여부 확인 필요»(R2-01). 입력은 잠긴 채 같은 주문을 계속 확인하고,
 * «새 주문 작성» 은 경고를 한 번 거쳐야만 시도를 버린다(이전 주문이 접수됐을 수 있어 같은 주문이 두 번 나갈 수 있음).
 */
export function NeedsCheckNotice({ content, onStartNew }: NeedsCheckNoticeProps) {
  const [isWarned, setIsWarned] = useState(false)

  return (
    <div role="status" className="flex flex-col gap-2 rounded-md border p-3 text-sm">
      <p className="font-medium">접수 여부 확인 필요</p>
      <p className="text-muted-foreground">
        서버가 주문을 받았는지 알 수 없습니다. 아래 미체결 주문에서 확인하세요. 입력은 잠겨 있고 같은 주문을 계속 확인합니다.
      </p>
      <PendingOrderLine content={content} />
      {isWarned ? (
        <div className="flex flex-col gap-2">
          <p className="font-medium">이전 주문이 접수됐을 수 있습니다. 새로 내면 같은 주문이 두 번 접수될 수 있습니다.</p>
          <div className="flex gap-2">
            <Button type="button" variant="destructive" onClick={onStartNew}>
              그래도 새 주문 작성
            </Button>
            <Button type="button" variant="outline" onClick={() => setIsWarned(false)}>
              취소
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button type="button" variant="outline" onClick={() => setIsWarned(true)}>
            새 주문 작성
          </Button>
        </div>
      )}
    </div>
  )
}
