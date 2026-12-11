import { apiKeyParamsSchema, createApiKeySchema } from '@bifrost/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { create, list, revoke } from './apiKeys.controller.js';

// Mounted at /projects/:projectId/api-keys, after the project has been loaded and its
// ownership checked, so every handler here can trust req.project.
export const apiKeysRouter = Router({ mergeParams: true });

apiKeysRouter.get('/', list);
apiKeysRouter.post('/', validate({ body: createApiKeySchema }), create);
apiKeysRouter.delete('/:keyId', validate({ params: apiKeyParamsSchema }), revoke);
