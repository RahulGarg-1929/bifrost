// Draws a small two-part badge ("DORA level | Elite") in the shape READMEs already use for CI
// status, in Bifrost's colours: a navy label and the level's colour with navy text (13.6:1 and
// at least 6.8:1). Plain string building: no dependency, and easy to test.

const LABEL_FILL = '#1e2638';
const LABEL_TEXT = '#f1f3f9';
const MESSAGE_TEXT = '#0e1626';

// Rough widths of Verdana 11px, the usual badge font. textLength then stretches or squeezes
// the text to exactly that width, so the badge looks right whatever font the viewer has.
const CHAR_WIDTH = 6.5;
const PADDING = 10;

const escapeXml = (text) =>
  text.replace(
    /[<>&"']/g,
    (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char],
  );

const textWidth = (text) => Math.round(text.length * CHAR_WIDTH);

/**
 * @param {object} badge
 * @param {string} badge.label left side, on navy ("DORA level")
 * @param {string} badge.message right side, on `color` ("Elite")
 * @param {string} badge.color a light hex colour for the right side (its text is dark)
 * @returns {string} an SVG document
 */
export function renderBadge({ label, message, color }) {
  const labelWidth = textWidth(label) + PADDING * 2;
  const messageWidth = textWidth(message) + PADDING * 2;
  const width = labelWidth + messageWidth;
  const title = escapeXml(`${label}: ${message}`);
  const safeLabel = escapeXml(label);
  const safeMessage = escapeXml(message);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${title}">
  <title>${title}</title>
  <clipPath id="r"><rect width="${width}" height="20" rx="3"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="${LABEL_FILL}"/>
    <rect x="${labelWidth}" width="${messageWidth}" height="20" fill="${color}"/>
  </g>
  <g font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">
    <text x="${labelWidth / 2}" y="14" fill="${LABEL_TEXT}" textLength="${textWidth(label)}">${safeLabel}</text>
    <text x="${labelWidth + messageWidth / 2}" y="14" fill="${MESSAGE_TEXT}" textLength="${textWidth(message)}">${safeMessage}</text>
  </g>
</svg>
`;
}
