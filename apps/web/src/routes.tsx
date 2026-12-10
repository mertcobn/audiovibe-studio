import type { RouteObject } from 'react-router'
import { Account } from './screens/Account'
import { EquipmentEditor } from './screens/EquipmentEditor'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { NewProject } from './screens/NewProject'
import { ProjectPage } from './screens/ProjectPage'
import { RequireSession } from './screens/RequireSession'
import { Privacy } from './screens/public/Privacy'
import { RouteError } from './screens/RouteError'
import { Shell } from './screens/Shell'
import { WorkspaceScreen } from './screens/workspace/Workspace'

export const routes: RouteObject[] = [
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/privacy', element: <Privacy />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <RequireSession><Shell /></RequireSession>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: 'new', element: <NewProject /> },
      { path: 'p/:id', element: <ProjectPage /> },
      { path: 'p/:id/equipment', element: <EquipmentEditor /> },
      { path: 'w/:id', element: <WorkspaceScreen /> },
      { path: 'blank', element: <WorkspaceScreen blank /> },
      { path: 'account', element: <Account /> },
      { path: '*', element: <Home /> },
    ],
  },
]
