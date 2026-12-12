/** The public badge's address, and the Markdown that shows it in a README with a link back. */
export function badgeLinks({ origin, projectId }) {
  const url = `${origin}/api/v1/badges/${projectId}/dora.svg`;
  return { url, markdown: `[![DORA level](${url})](${origin})` };
}
