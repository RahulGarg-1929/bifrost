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
