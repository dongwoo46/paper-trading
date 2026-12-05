import { Badge, Button, createTheme, NavLink, Paper, SegmentedControl, Table, Tabs, Tooltip } from '@mantine/core'

// 상승=red, 하락=blue 는 Mantine 팔레트 이름으로만 표현. 주 색은 indigo 로 두어 하락(blue)과 구분.
export const theme = createTheme({
  primaryColor: 'indigo',
  primaryShade: { light: 6, dark: 5 },
  defaultRadius: 'sm',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", Roboto, sans-serif',
  headings: { fontWeight: '650' },
  components: {
    Paper: Paper.extend({ defaultProps: { withBorder: true, radius: 'md' } }),
    Button: Button.extend({ defaultProps: { size: 'xs' } }),
    Badge: Badge.extend({ defaultProps: { variant: 'light', radius: 'sm' } }),
    Table: Table.extend({
      defaultProps: { highlightOnHover: true, verticalSpacing: 6, horizontalSpacing: 'sm', fz: 'xs', stickyHeader: true },
    }),
    Tabs: Tabs.extend({ defaultProps: { variant: 'default' } }),
    NavLink: NavLink.extend({ defaultProps: { variant: 'light', fz: 'sm' } }),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { size: 'xs' } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true } }),
  },
})
