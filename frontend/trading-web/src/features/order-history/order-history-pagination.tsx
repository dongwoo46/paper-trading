import type { Page } from "./order-history-filter"
import { Button } from "@/shared/ui/button"

type PaginationProps = {
  page: Page<unknown>
  onPageChange: (page: number) => void
}

/** 화면 페이지 이동(20건씩): 이전·다음, 쪽 번호와 총 건수 */
export function OrderHistoryPagination({ page, onPageChange }: PaginationProps) {
  return (
    <nav aria-label="페이지 이동" className="flex items-center justify-end gap-2 text-sm">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page.page <= 1}
        onClick={() => onPageChange(page.page - 1)}
      >
        이전
      </Button>
      <span>{`${page.page} / ${page.pageCount} 페이지 · 총 ${page.total}건`}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page.page >= page.pageCount}
        onClick={() => onPageChange(page.page + 1)}
      >
        다음
      </Button>
    </nav>
  )
}
