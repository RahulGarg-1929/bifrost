import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { DashboardPage } from './pages/dashboard/DashboardPage.jsx';
import { DeploymentsPage } from './pages/deployments/DeploymentsPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { IncidentsPage } from './pages/incidents/IncidentsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProjectLayout } from './pages/projects/ProjectLayout.jsx';
import { ProjectsPage } from './pages/projects/ProjectsPage.jsx';
import { SettingsPage } from './pages/settings/SettingsPage.jsx';

// All client-side routes in one place. Feature pages (login, projects, dashboard,
// deployments, incidents, settings) are added here as they are built.
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="deployments" element={<DeploymentsPage />} />
          <Route path="incidents" element={<IncidentsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
