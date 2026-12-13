import { Route, Routes } from 'react-router';
import { AuthLayout } from './components/AuthLayout.jsx';
import { Layout } from './components/Layout.jsx';
import { ScrollToTop } from './lib/ScrollToTop.jsx';
import { DashboardPage } from './pages/dashboard/DashboardPage.jsx';
import { HomePage } from './pages/home/HomePage.jsx';
import { DeploymentsPage } from './pages/deployments/DeploymentsPage.jsx';
import { IncidentsPage } from './pages/incidents/IncidentsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProjectLayout } from './pages/projects/ProjectLayout.jsx';
import { ProjectsPage } from './pages/projects/ProjectsPage.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPage.jsx';
import { SettingsPage } from './pages/settings/SettingsPage.jsx';
import { FirstRunPage } from './pages/welcome/FirstRunPage.jsx';

// The public front page and authentication pages, then the signed-in application routes.
export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route index element={<HomePage />} />
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route element={<Layout />}>
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="welcome" element={<FirstRunPage />} />
          <Route path="projects/:projectId" element={<ProjectLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="deployments" element={<DeploymentsPage />} />
            <Route path="incidents" element={<IncidentsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
