import { useId } from "react"

import { RegionBody, type DataRegionProps } from "@/shared/ui/data-region"

type HealthSectionProps = Omit<DataRegionProps, "actions" | "note">

/** 카드 안의 한 줄 영역: 제목(h3) + 본문 4상태, 줄마다 따로 실패·재시도 */
export function HealthSection({ title, children, ...body }: HealthSectionProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-sm font-medium">
        {title}
      </h3>
      <RegionBody {...body}>{children}</RegionBody>
    </section>
  )
}
