// devkit:test-exempt 상태 글자 표를 공용 파일로 옮긴 것뿐(동작 그대로), pages/home/home-page.test.tsx 의 «연동·수집 상태» 시험이 같은 글자를 이미 단언함
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"

import { combineQueries } from "@/shared/api/combine-queries"
import { WS_STATUS_LABEL as STATUS_LABEL } from "@/features/connection-status/ws-status-view"
import { fetchKisWsHealth, fetchSubscriptionStatus } from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"
import { DataRegion } from "@/shared/ui/data-region"

const NO_REPORT_MESSAGE = "보고된 연결이 없습니다"

type Group = { id: string; title: string; to: string; lines: string[] }

/** 셸 내비 점과 같은 쿼리 키(같은 요청 공유), 상태 글자 줄은 서버가 보고한 연결마다 하나 */
function useConnectionGroups() {
  const wsHealth = useQuery({
    queryKey: queryKeys.kisWsHealth,
    queryFn: ({ signal }) => fetchKisWsHealth(signal),
  })
  const subscription = useQuery({
    queryKey: queryKeys.subscriptionStatus,
    queryFn: ({ signal }) => fetchSubscriptionStatus(signal),
  })
  const groups: Group[] = [
    {
      id: "broker",
      title: "브로커 연동",
      to: "/broker",
      lines: (wsHealth.data ?? []).map((item) => `KIS 시세 WebSocket ${item.mode} · ${STATUS_LABEL[item.status]}`),
    },
    {
      id: "collector",
      title: "수집 현황·구독 관리",
      to: "/collector",
      lines: (subscription.data?.modes ?? []).map((item) => `${item.mode} · ${STATUS_LABEL[item.connectionStatus]}`),
    },
  ]
  return { combined: combineQueries([wsHealth, subscription]), groups }
}

function GroupRow({ group }: { group: Group }) {
  return (
    <div role="group" aria-label={`${group.title} 상태`} className="flex flex-col gap-1">
      <Link to={group.to} className="font-medium underline-offset-4 hover:underline">
        {group.title}
      </Link>
      {group.lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">{NO_REPORT_MESSAGE}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 text-sm">
          {group.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 홈 C 연동·수집 상태 요약(v3 §4): 브로커별 한 줄(1차 구현은 KIS 시세 WebSocket) + 수집 연결 상태, 제목을 눌러 해당 화면으로 */
export function ConnectionSummaryRegion() {
  const { combined, groups } = useConnectionGroups()

  return (
    <DataRegion
      title="연동·수집 상태"
      status={combined.status}
      emptyMessage="연결 상태가 없습니다"
      error={combined.error}
      staleSince={combined.staleSince}
      onRetry={combined.retry}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((group) => (
          <GroupRow key={group.id} group={group} />
        ))}
      </div>
    </DataRegion>
  )
}
