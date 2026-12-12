import { createApiKeySchema } from '@bifrost/shared';
import { useState } from 'react';
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from '../../api/apiKeys.js';
import { fieldErrors, validationErrors } from '../../api/errors.js';
import { CopyButton } from '../../components/CopyButton.jsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  Spinner,
  TextField,
  useToast,
} from '../../components/ui/index.js';
import { formatDateTime } from '../../lib/format.js';

/** The project's API keys: create one (shown once), see when each was last used, revoke. */
export function ApiKeysSection({ projectId }) {
  const { data: keys, error, isPending } = useApiKeys(projectId);

  return (
    <Card as="section" aria-labelledby="api-keys-heading">
      <h2 id="api-keys-heading" className="text-lg font-semibold">
        API keys
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        Your CI pipeline sends deployments with a key. A key only works for this project, and
        Bifrost stores only a hash of it.
      </p>

      <CreateKeyForm projectId={projectId} />

      {isPending && (
        <p role="status" className="mt-6 flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> Loading keys...
        </p>
      )}
      {error && (
        <Alert tone="error" title="Could not load the keys" className="mt-6">
          {error.message}
        </Alert>
      )}
      {keys?.length === 0 && <p className="mt-6 text-sm text-fg-muted">No keys yet.</p>}
      {keys?.length > 0 && (
        <div className="relative mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-fg-subtle">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Name
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Key
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Created
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Last used
                </th>
                <th scope="col" className="py-2 font-medium">
                  <span className="sr-only">Status and actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((apiKey) => (
                <KeyRow key={apiKey.id} projectId={projectId} apiKey={apiKey} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function CreateKeyForm({ projectId }) {
  const createKey = useCreateApiKey(projectId);
  const [clientErrors, setClientErrors] = useState({});
  const errors = { ...fieldErrors(createKey.error), ...clientErrors };
  const newKey = createKey.data;

  function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const parsed = createApiKeySchema.safeParse({ name: new FormData(formElement).get('name') });
    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    createKey.mutate(parsed.data, { onSuccess: () => formElement.reset() });
  }

  if (newKey) {
    return (
      <div className="mt-6 rounded-lg border border-ok/30 bg-ok/10 p-4">
        <h3 className="font-semibold text-ok">Copy the key for {newKey.name} now</h3>
        <p className="mt-1 text-sm text-ok">
          This is the only time it is shown. If you lose it, revoke it and create a new one.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <code
            aria-label="New API key"
            className="rounded border border-ok/30 bg-surface px-2 py-1 font-mono text-xs break-all text-fg"
          >
            {newKey.key}
          </code>
          <CopyButton text={newKey.key} label="Copy key" />
        </div>
        <Button className="mt-4" size="sm" onClick={() => createKey.reset()}>
          I have saved it
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-wrap items-start gap-3">
      <TextField
        label="New key name"
        name="name"
        placeholder="GitHub Actions"
        error={errors.name}
        className="w-64"
      />
      <Button type="submit" className="mt-6" isLoading={createKey.isPending}>
        Create key
      </Button>
      {createKey.error && !errors.name && (
        <Alert tone="error" title="Could not create the key" className="w-full">
          {createKey.error.message}
        </Alert>
      )}
    </form>
  );
}

function KeyRow({ projectId, apiKey }) {
  const revokeKey = useRevokeApiKey(projectId);
  const toast = useToast();
  const [isConfirming, setIsConfirming] = useState(false);
  const isRevoked = Boolean(apiKey.revokedAt);

  return (
    <tr className="border-t border-line-subtle align-middle">
      <td className="py-3 pr-4 font-medium text-fg">{apiKey.name}</td>
      <td className="py-3 pr-4 font-mono text-xs">{apiKey.prefix}…</td>
      <td className="py-3 pr-4 whitespace-nowrap">{formatDateTime(apiKey.createdAt)}</td>
      <td className="py-3 pr-4 whitespace-nowrap">
        {apiKey.lastUsedAt ? formatDateTime(apiKey.lastUsedAt) : 'Never'}
      </td>
      <td className="py-3 text-right">
        {isRevoked && <Badge tone="slate">Revoked {formatDateTime(apiKey.revokedAt)}</Badge>}
        {!isRevoked && !isConfirming && (
          <Button variant="secondary" size="sm" onClick={() => setIsConfirming(true)}>
            Revoke
          </Button>
        )}
        {!isRevoked && isConfirming && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="text-sm text-fg-secondary">Pipelines using it will stop working.</span>
            <Button
              variant="danger"
              size="sm"
              isLoading={revokeKey.isPending}
              onClick={() =>
                revokeKey.mutate(apiKey.id, { onSuccess: () => toast.show('API key revoked') })
              }
            >
              Yes, revoke
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsConfirming(false)}>
              Keep it
            </Button>
          </div>
        )}
        {revokeKey.error && (
          <p role="alert" className="mt-1 text-sm text-bad">
            {revokeKey.error.message}
          </p>
        )}
      </td>
    </tr>
  );
}
