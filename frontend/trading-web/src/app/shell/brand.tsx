import { cn } from "cn"

/** v3 §2-1 서비스명·부제 */
export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className={cn("flex flex-col px-3", collapsed && "sr-only")}>
      <span className="text-base font-semibold">Paper Trading</span>
      <span className="text-xs text-muted-foreground">투자 실험실</span>
    </div>
  )
}
