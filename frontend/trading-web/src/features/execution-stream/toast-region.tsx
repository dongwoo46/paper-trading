import { XIcon } from "lucide-react"

import { Button } from "@/shared/ui/button"

import type { Toast, ToastTone } from "./execution-toast"

// RULE-05: 매수·매도 톤은 손익 톤과 분리, 색 외에 제목 글자로도 구분
const TONE_CLASS: Record<ToastTone, string> = {
  buy: "text-tone-buy",
  sell: "text-tone-sell",
  error: "text-destructive",
  neutral: "text-foreground",
}

type ToastRegionProps = {
  toasts: readonly Toast[]
  onDismiss: (id: number) => void
}

/** 앱 전체 알림 스택 하나(체결·구독 변경 결과가 함께 쌓임) */
export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  return (
    <section
      aria-label="체결 알림"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex max-h-[calc(100dvh-2rem)] w-80 max-w-[calc(100vw-2rem)] flex-col-reverse overflow-y-auto"
    >
      {/* 스크롤 원점 아래용 거꾸로 방향 영역 + 단일 자식(화면·탭 순서 = 쌓인 순서) */}
      <div className="flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className={`font-medium ${TONE_CLASS[toast.tone]}`}>{toast.title}</p>
              {toast.detail !== null && <p>{toast.detail}</p>}
              {toast.note !== null && (
                <p className="text-xs text-muted-foreground">{toast.note}</p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="체결 알림 닫기"
              onClick={() => onDismiss(toast.id)}
            >
              <XIcon aria-hidden />
            </Button>
          </div>
        ))}
      </div>
    </section>
  )
}
