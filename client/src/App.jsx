import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { DashboardPage } from './pages/dashboard/DashboardPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProjectLayout } from './pages/projects/ProjectLayout.jsx';
import { ProjectsPage } from './pages/projects/ProjectsPage.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPage.jsx';

// Public authentication pages and the signed-in application routes.
export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectLayout />}>
          <Route index element={<DashboardPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
