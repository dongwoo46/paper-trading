import { useId } from "react"

import { SOURCE_LABEL, SUBSCRIPTION_SOURCES, type SubscriptionSourceId } from "@/shared/api/subscription-sources"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

type SourceControlsProps = {
  source: SubscriptionSourceId
  onSource: (source: SubscriptionSourceId) => void
  /** KIS 모드 선택지, 둘 이상일 때만 선택 칸을 보임 */
  modes: readonly string[]
  mode: string
  onMode: (mode: string) => void
}

const isSource = (value: string): value is SubscriptionSourceId =>
  (SUBSCRIPTION_SOURCES as readonly string[]).includes(value)

/** 소스 선택(v3 §8-2 상단): KIS 실시간·Upbit·일봉 pykrx·일봉 yfinance·거시 FRED */
export function SourceControls({ source, onSource, modes, mode, onMode }: SourceControlsProps) {
  const sourceId = useId()
  const modeId = useId()

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <label htmlFor={sourceId}>소스</label>
      <NativeSelect
        id={sourceId}
        value={source}
        onChange={(event) => isSource(event.target.value) && onSource(event.target.value)}
      >
        {SUBSCRIPTION_SOURCES.map((id) => (
          <NativeSelectOption key={id} value={id}>
            {SOURCE_LABEL[id]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {source === "kis" && modes.length > 1 && (
        <>
          <label htmlFor={modeId}>모드</label>
          <NativeSelect id={modeId} value={mode} onChange={(event) => onMode(event.target.value)}>
            {modes.map((item) => (
              <NativeSelectOption key={item} value={item}>
                {item}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </>
      )}
    </div>
  )
}
