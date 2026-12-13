import { DEMO_ACCOUNT } from '@bifrost/shared';
import mongoose from 'mongoose';
import { createApiKey } from '../modules/apiKeys/apiKeys.service.js';
import { registerUser } from '../modules/auth/auth.service.js';
import { User } from '../modules/auth/user.model.js';
import { Deployment } from '../modules/deployments/deployment.model.js';
import { Incident } from '../modules/incidents/incident.model.js';
import { Project } from '../modules/projects/project.model.js';
import { createProject, deleteProject } from '../modules/projects/projects.service.js';
import { generateHistory } from './history.js';
import { DEMO_PROJECTS } from './profiles.js';
import { createRng } from './random.js';

/**
 * Creates (or rebuilds) the demo account with two projects and `days` days of history.
 * Safe to run again at any time: it only ever deletes projects owned by the demo user,
 * never anyone else's data.
 */
export async function seedDemo({ now = new Date(), days = 180 } = {}) {
  const user =
    (await User.findOne({ email: DEMO_ACCOUNT.email })) ?? (await registerUser(DEMO_ACCOUNT));

  for (const project of await Project.find({ ownerId: user._id })) {
    await deleteProject(project);
  }

  const projects = [];
  for (const profile of DEMO_PROJECTS) {
    const project = await createProject(user._id, profile.project);
    await createApiKey(project, user._id, { name: 'GitHub Actions' });

    const history = generateHistory({ profile, rng: createRng(profile.seed), now, days });
    const ids = history.deployments.map(() => new mongoose.Types.ObjectId());

    await Deployment.insertMany(
      history.deployments.map((deployment, index) => ({
        ...deployment,
        _id: ids[index],
        projectId: project._id,
        source: 'ci',
      })),
    );
    await Incident.insertMany(
      history.incidents.map(({ deploymentIndex, ...incident }) => ({
        ...incident,
        projectId: project._id,
        causedByDeploymentId: deploymentIndex === undefined ? null : ids[deploymentIndex],
      })),
    );

    projects.push({
      id: project.id,
      name: project.name,
      deployments: history.deployments.length,
      incidents: history.incidents.length,
    });
  }

  return { email: DEMO_ACCOUNT.email, projects };
}

/**
 * Re-seeds the demo when its newest deployment is older than `maxAgeHours`, so the live
 * demo never goes stale: the history is generated relative to "now", and without this the
 * last 30 days would empty out day by day after the last seed. Does nothing when there is
 * no demo account yet (seeding the first time stays a deliberate `npm run seed`).
 *
 * Returns { refreshed, latest } so the caller can log what happened.
 */
export async function refreshDemoIfStale({ maxAgeHours, now = new Date() }) {
  const user = await User.findOne({ email: DEMO_ACCOUNT.email }).select('_id').lean();
  if (!user) return { refreshed: false, latest: null };

  const projectIds = await Project.find({ ownerId: user._id }).distinct('_id');
  const newest = await Deployment.findOne({ projectId: { $in: projectIds } })
    .sort({ deployedAt: -1 })
    .select('deployedAt')
    .lean();
  const latest = newest?.deployedAt ?? null;

  if (latest && now.getTime() - latest.getTime() < maxAgeHours * 60 * 60 * 1000) {
    return { refreshed: false, latest };
  }
  await seedDemo({ now });
  return { refreshed: true, latest };
}
