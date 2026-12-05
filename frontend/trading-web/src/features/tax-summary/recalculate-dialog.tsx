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

type RecalculateDialogProps = {
  open: boolean
  taxYear: number
  /** 아직 끝나지 않은 과세연도, 서버가 강제 재계산(force)으로만 받음 */
  isUnclosed: boolean
  /** 지금 보이는 요약이 확정(FINAL), 서버가 재계산하면 초안(DRAFT)으로 되돌림(TaxSummary.kt) */
  isFinal: boolean
  onConfirm: () => void
  onClose: () => void
}

/** 세금 재계산 확인 단계(RULE-07): 확인 전에는 요청을 보내지 않음 */
export function RecalculateDialog({ open, taxYear, isUnclosed, isFinal, onConfirm, onClose }: RecalculateDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>세금 재계산 확인</AlertDialogTitle>
          <AlertDialogDescription>
            {`${taxYear}년 세금 요약을 서버에서 다시 계산합니다. 기존 요약 값이 새 계산 결과로 바뀝니다.`}
          </AlertDialogDescription>
          {isFinal && (
            <AlertDialogDescription>확정된 요약이 초안으로 바뀝니다.</AlertDialogDescription>
          )}
          {isUnclosed && (
            <AlertDialogDescription>
              아직 끝나지 않은 과세연도라 강제 재계산으로 실행하며, 결과는 확정 전 초안입니다.
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>닫기</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>재계산 실행</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
