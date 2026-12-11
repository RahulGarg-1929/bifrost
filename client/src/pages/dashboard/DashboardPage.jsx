import { useOutletContext } from 'react-router';
import { Card } from '../../components/ui/index.js';

// Placeholder: the metrics dashboard (five DORA metrics, trends, daily chart) is built next.
// Data: GET /api/v1/projects/:projectId/metrics?days=30|90&environment=...
export function DashboardPage() {
  const { project } = useOutletContext();

  return (
    <Card>
      <h2 className="font-semibold">Dashboard</h2>
      <p className="mt-1 text-sm text-slate-600">
        The delivery metrics for {project.name} will appear here.
      </p>
    </Card>
  );
}
