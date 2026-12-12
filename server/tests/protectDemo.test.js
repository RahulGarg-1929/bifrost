import { DEMO_ACCOUNT } from '@bifrost/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signedInAgent } from './helpers/auth.js';
import { projectWithKey } from './helpers/project.js';

const app = createApp();

// A project with one deployment and one incident, owned by the given agent.
async function projectWithHistory(agent) {
  const { project } = await projectWithKey(agent);
  const base = `/api/v1/projects/${project.id}`;
  const deployment = await agent
    .post(`${base}/deployments`)
    .send({ environment: 'production', status: 'success' })
    .expect(201);
  const incident = await agent
    .post(`${base}/incidents`)
    .send({ title: 'Checkout returns 500s', severity: 'sev2', environment: 'production' })
    .expect(201);
  return { base, deploymentId: deployment.body.data.id, incidentId: incident.body.data.id };
}

const demoAgent = () =>
  signedInAgent(app, { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });

describe('the shared demo account', () => {
  it.each([
    ['renaming the project', (a, ids) => a.patch(ids.base).send({ name: 'Renamed' })],
    ['deleting the project', (a, ids) => a.delete(ids.base)],
    ['deleting a deployment', (a, ids) => a.delete(`${ids.base}/deployments/${ids.deploymentId}`)],
    ['deleting an incident', (a, ids) => a.delete(`${ids.base}/incidents/${ids.incidentId}`)],
  ])('cannot do %s', async (_name, send) => {
    const { agent } = await demoAgent();
    const ids = await projectWithHistory(agent);

    const res = await send(agent, ids).expect(403);

    expect(res.body.error).toMatchObject({
      code: 'FORBIDDEN',
      message: expect.stringContaining('shared demo account'),
    });
    // Nothing changed.
    const project = await agent.get(ids.base).expect(200);
    expect(project.body.data.name).toBe('Checkout API');
    await agent.get(`${ids.base}/deployments/${ids.deploymentId}`).expect(200);
    await agent.get(`${ids.base}/incidents/${ids.incidentId}`).expect(200);
  });

  it('can still add things and resolve incidents', async () => {
    const { agent } = await demoAgent();
    const ids = await projectWithHistory(agent); // created a project, deployment, incident

    const resolved = await agent
      .patch(`${ids.base}/incidents/${ids.incidentId}`)
      .send({ resolvedAt: new Date().toISOString() })
      .expect(200);
    expect(resolved.body.data.status).toBe('resolved');
  });
});

describe('any other account', () => {
  it('can rename and delete as usual', async () => {
    const { agent } = await signedInAgent(app);
    const ids = await projectWithHistory(agent);

    await agent.delete(`${ids.base}/deployments/${ids.deploymentId}`).expect(204);
    await agent.delete(`${ids.base}/incidents/${ids.incidentId}`).expect(204);
    await agent.patch(ids.base).send({ name: 'Renamed' }).expect(200);
    await agent.delete(ids.base).expect(204);
  });
});
