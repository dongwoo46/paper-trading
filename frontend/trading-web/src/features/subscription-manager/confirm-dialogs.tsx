import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog"

type UnsubscribeDialogProps = {
  /** 해지하려는 코드, 없으면 닫힘 */
  code: string | null
  onConfirm: () => void
  onClose: () => void
}

/** 구독 해지 확인 단계(RULE-07): 확인 전에는 요청을 보내지 않음 */
export function UnsubscribeDialog({ code, onConfirm, onClose }: UnsubscribeDialogProps) {
  return (
    <AlertDialog open={code !== null} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>구독 해지 확인</AlertDialogTitle>
          <AlertDialogDescription>{`${code ?? ""} 구독을 해지합니다.`}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>닫기</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>해지</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

type CollectDialogProps = {
  open: boolean
  /** 수집 대상 = 그 소스의 구독 중 종목 수 */
  targetCount: number
  onConfirm: () => void
  onClose: () => void
}

/** 일봉 일괄 수집 확인 단계: 대상 수를 보이고 확인 전에는 요청을 보내지 않음 */
export function DailyCollectDialog({ open, targetCount, onConfirm, onClose }: CollectDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>일봉 일괄 수집 확인</AlertDialogTitle>
          <AlertDialogDescription>
            {`구독 중인 ${targetCount}종목의 일봉을 수집합니다. 시간이 오래 걸릴 수 있습니다.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>닫기</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>수집 실행</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
