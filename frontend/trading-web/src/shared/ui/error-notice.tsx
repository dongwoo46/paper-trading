import { ApiError } from "@/shared/api/error"
import { Button } from "@/shared/ui/button"

const GENERIC_MESSAGE = "문제가 생겨 불러오지 못했습니다."

type ErrorNoticeProps = {
  error: unknown
  onRetry: () => void
  /** 화면 명세가 정한 오류 문구, 있으면 공용·서버 사용자 문구 대신 이 문구(접은 서버 원문은 그대로) */
  message?: string
}

/** D14·EDGE-05 사용자 문구 + 접은 서버 원문(원문은 ApiError 생성 때 이미 가림, P5), ApiError 아닌 예외는 메시지를 싣지 않음 */
export function ErrorNotice({ error, onRetry, message }: ErrorNoticeProps) {
  const apiError = error instanceof ApiError ? error : null
  const rawMessage = apiError?.rawMessage ?? null

  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm">
      <p>{message ?? apiError?.userMessage ?? GENERIC_MESSAGE}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        다시 시도
      </Button>
      {rawMessage !== null && rawMessage !== "" && (
        <details className="max-w-full text-muted-foreground">
          <summary className="cursor-pointer">서버 원문 보기</summary>
          <p className="mt-1 break-words whitespace-pre-wrap">{rawMessage}</p>
        </details>
      )}
    </div>
  )
}
