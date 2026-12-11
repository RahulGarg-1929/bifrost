import { AppError } from '../lib/AppError.js';

const PARTS = ['params', 'query', 'body'];

/**
 * Validates the request against Zod schemas before the controller runs.
 *
 *   router.post('/', validate({ body: createProjectSchema }), controller.create);
 *
 * Parsed values (with coercions and defaults applied) land on req.valid.body,
 * req.valid.params and req.valid.query. Controllers read from req.valid only.
 * Express 5 makes req.query a read-only getter, so we never write back to it.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const valid = {};
    const details = [];

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({ location: part, path: issue.path.join('.'), message: issue.message });
        }
      }
    }

    if (details.length > 0) {
      throw AppError.badRequest('Invalid request', details);
    }

    // Merge per part instead of replacing it: a nested router validates its own params
    // (:keyId) and must not drop the ones a parent router already checked (:projectId).
    req.valid ??= {};
    for (const [part, data] of Object.entries(valid)) {
      req.valid[part] = { ...req.valid[part], ...data };
    }
    next();
  };
}
