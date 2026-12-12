import { DORA_LEVEL_LABELS } from '@bifrost/shared';
import { cx } from './ui/cx.js';
import { LEVEL_STYLES } from './levels.js';

// A DORA level as a coloured pill: "● Medium". The word carries the meaning; colour repeats it.
export function LevelPill({ level, className }) {
  const style = LEVEL_STYLES[level];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
        style.soft,
        style.text,
        className,
      )}
    >
      <span aria-hidden="true" className={cx('size-1.5 rounded-full', style.bg)} />
      {DORA_LEVEL_LABELS[level]}
    </span>
  );
}
