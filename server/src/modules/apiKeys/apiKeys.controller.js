import { createApiKey, listApiKeys, revokeApiKey } from './apiKeys.service.js';

export async function list(req, res) {
  res.json({ data: await listApiKeys(req.project) });
}

// The only response that ever contains the full key. The UI must show it once
// and tell the user to copy it now.
export async function create(req, res) {
  const { apiKey, key } = await createApiKey(req.project, req.user._id, req.valid.body);
  res.status(201).json({ data: { ...apiKey.toJSON(), key } });
}

export async function revoke(req, res) {
  res.json({ data: await revokeApiKey(req.project, req.valid.params.keyId) });
}
