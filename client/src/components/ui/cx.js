// Joins class names and drops empty ones: cx('a', isOn && 'b', undefined) -> 'a b'.
export function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}
