import { findOwnedProject } from './projects.service.js';

// Runs before every /projects/:projectId route: loads the project once, checks that the
// signed-in user owns it, and hands it to the next handlers as req.project.
export async function loadProject(req, _res, next) {
  req.project = await findOwnedProject(req.user._id, req.valid.params.projectId);
  next();
}
