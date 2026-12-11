// The GitHub Actions step shown on the settings page. It is built here, not in JSX, so it can
// be tested, and so the "${{ }}" expressions GitHub Actions needs are plain text.

const INGEST_PATH = '/api/v1/ingest/deployments';

/**
 * A step to add at the end of a deploy job. It reports the run as one deployment, with
 * a run id as externalId so a retried report can never count twice, and the commit time
 * so lead time can be measured. The key itself is never part of the snippet: it is read
 * from a repository secret.
 */
export function githubActionsStep({ origin, environment }) {
  return [
    '# Last step of your deploy job. It needs actions/checkout earlier in the job, and',
    '# a repository secret named BIFROST_API_KEY that holds the key.',
    '- name: Report deployment to Bifrost',
    '  if: ${{ !cancelled() }}',
    '  env:',
    '    BIFROST_API_KEY: ${{ secrets.BIFROST_API_KEY }}',
    "    STATUS: ${{ job.status == 'success' && 'success' || 'failed' }}",
    '  run: |',
    '    jq -n \\',
    '      --arg externalId "gh-${{ github.run_id }}-${{ github.run_attempt }}" \\',
    `      --arg environment "${environment}" \\`,
    '      --arg status "$STATUS" \\',
    '      --arg commitSha "${{ github.sha }}" \\',
    '      --arg ref "${{ github.ref_name }}" \\',
    '      --arg committedAt "$(git log -1 --format=%cI)" \\',
    '      --arg url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}" \\',
    "      '$ARGS.named' |",
    `    curl -fsS -X POST "${origin}${INGEST_PATH}" \\`,
    '      -H "Authorization: Bearer $BIFROST_API_KEY" \\',
    '      -H "Content-Type: application/json" \\',
    '      --data-binary @-',
  ].join('\n');
}
