import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/sheet"

import { NavList } from "./nav-list"

type NavDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** 폭 768 미만에서 햄버거로 여는 내비 서랍(ESC 닫기·포커스 이동은 Dialog 가 처리) */
export function NavDrawer({ open, onOpenChange }: NavDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Paper Trading</SheetTitle>
          <SheetDescription>투자 실험실</SheetDescription>
        </SheetHeader>
        <nav aria-label="서랍 주 메뉴">
          <NavList onNavigate={() => onOpenChange(false)} />
        </nav>
      </SheetContent>
    </Sheet>
  )
}
