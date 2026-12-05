import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { Notifications } from '@mantine/notifications'
import 'dayjs/locale/ko'
import App from './App.tsx'
import { AppProvider } from './state.tsx'
import { theme } from './theme.ts'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Notifications position="top-right" />
      <DatesProvider settings={{ locale: 'ko' }}>
        <AppProvider>
          <App />
        </AppProvider>
      </DatesProvider>
    </MantineProvider>
  </StrictMode>,
)
