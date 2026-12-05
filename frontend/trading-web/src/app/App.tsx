import { BrowserRouter } from "react-router"

import { AppProviders } from "./providers/app-providers"
import { createAppQueryClient } from "./query-client"
import { AppRoutes } from "./routes"

const queryClient = createAppQueryClient()

export function App() {
  return (
    <AppProviders queryClient={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  )
}
