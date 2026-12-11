import { describe, expect, it } from 'vitest';
import { ensureIndexes } from '../src/db/connect.js';
import { User } from '../src/modules/auth/user.model.js';
import { Deployment } from '../src/modules/deployments/deployment.model.js';

describe('ensureIndexes', () => {
  it('builds the unique indexes the API relies on before anything else runs', async () => {
    await ensureIndexes();

    const userIndexes = await User.collection.indexes();
    expect(userIndexes).toContainEqual(
      expect.objectContaining({ key: { email: 1 }, unique: true }),
    );

    const deploymentIndexes = await Deployment.collection.indexes();
    expect(deploymentIndexes).toContainEqual(
      expect.objectContaining({
        key: { projectId: 1, externalId: 1 },
        unique: true,
        partialFilterExpression: { externalId: { $type: 'string' } },
      }),
    );
  });
});
