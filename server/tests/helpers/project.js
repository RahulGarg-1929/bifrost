/**
 * Creates a project for a signed-in agent and an API key for it.
 * Returns the project, the plain key and a ready-to-use Authorization header value.
 */
export async function projectWithKey(agent, body = { name: 'Checkout API' }) {
  const projectRes = await agent.post('/api/v1/projects').send(body).expect(201);
  const project = projectRes.body.data;

  const keyRes = await agent
    .post(`/api/v1/projects/${project.id}/api-keys`)
    .send({ name: 'CI' })
    .expect(201);

  return { project, key: keyRes.body.data.key, auth: `Bearer ${keyRes.body.data.key}` };
}
