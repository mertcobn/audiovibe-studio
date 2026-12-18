import type { RouteObject } from 'react-router'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { RequireSession } from './screens/RequireSession'
import { Landing } from './screens/public/Landing'
import { Diagnose } from './screens/public/Diagnose'
import { Plugins } from './screens/public/Plugins'
import { Privacy } from './screens/public/Privacy'
import { RouteError } from './screens/RouteError'
import { Shell } from './screens/Shell'

// Giriş, kabuk ve ana sayfa ilk pakette; diğer sayfalar açılınca yüklenir (roadmap B1).
export const routes: RouteObject[] = [
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/privacy', element: <Privacy />, errorElement: <RouteError /> },
  { path: '/tani', element: <Diagnose />, errorElement: <RouteError /> },
  { path: '/plugins', element: <Plugins />, errorElement: <RouteError /> },
  { path: '/', element: <Landing />, errorElement: <RouteError /> },
  {
    element: <RequireSession><Shell /></RequireSession>,
    errorElement: <RouteError />,
    children: [
      { path: 'panel', element: <Home /> },
      { path: 'new', lazy: async () => ({ Component: (await import('./screens/NewProject')).NewProject }) },
      { path: 'p/:id', lazy: async () => ({ Component: (await import('./screens/ProjectPage')).ProjectPage }) },
      { path: 'p/:id/equipment', lazy: async () => ({ Component: (await import('./screens/EquipmentEditor')).EquipmentEditor }) },
      { path: 'w/:id', lazy: async () => ({ Component: (await import('./screens/workspace/Workspace')).WorkspaceScreen }) },
      { path: 'blank', lazy: async () => { const { WorkspaceScreen } = await import('./screens/workspace/Workspace'); return { Component: () => <WorkspaceScreen blank /> } } },
      { path: 'account', lazy: async () => ({ Component: (await import('./screens/Account')).Account }) },
      { path: '*', element: <Home /> },
    ],
  },
]
