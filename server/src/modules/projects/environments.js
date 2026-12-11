import { AppError } from '../../lib/AppError.js';

// Each project has its own list of environments, so this cannot be checked by a Zod schema:
// it needs the project. Used by deployments and incidents.
export function assertKnownEnvironment(project, environment) {
  if (!project.environments.includes(environment)) {
    throw AppError.badRequest('Invalid request', [
      {
        location: 'body',
        path: 'environment',
        message: `Unknown environment. This project has: ${project.environments.join(', ')}`,
      },
    ]);
  }
}
