// "staging, production" -> ['staging', 'production']: the environments text field as a list.
export function parseEnvironments(text) {
  return text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}
