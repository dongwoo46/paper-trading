import { Link } from "react-router"

export const NOT_FOUND_TITLE = "페이지를 찾을 수 없습니다"

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-lg font-medium">{NOT_FOUND_TITLE}</h1>
      <Link to="/" className="text-sm underline underline-offset-4">
        홈으로
      </Link>
    </div>
  )
}
