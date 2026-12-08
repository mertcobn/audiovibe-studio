import type { RouteObject } from 'react-router'
import { Account } from './screens/Account'
import { EquipmentEditor } from './screens/EquipmentEditor'
import { Home } from './screens/Home'
import { NewProject } from './screens/NewProject'
import { ProjectPage } from './screens/ProjectPage'
import { Shell } from './screens/Shell'
import { WorkspacePlaceholder } from './screens/WorkspacePlaceholder'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <Home /> },
      { path: 'new', element: <NewProject /> },
      { path: 'p/:id', element: <ProjectPage /> },
      { path: 'p/:id/equipment', element: <EquipmentEditor /> },
      { path: 'w/:id', element: <WorkspacePlaceholder /> },
      { path: 'blank', element: <WorkspacePlaceholder /> },
      { path: 'account', element: <Account /> },
      { path: '*', element: <Home /> },
    ],
  },
]
