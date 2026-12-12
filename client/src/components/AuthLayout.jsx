import { DORA_LEVEL_LABELS } from '@bifrost/shared';
import { Outlet } from 'react-router';
import { LEVEL_SUMMARIES } from '../pages/home/content.js';
import { BrandMark } from './BrandMark.jsx';
import { LEVEL_STYLES } from './levels.js';
import { cx } from './ui/cx.js';

const LEVELS_HIGH_TO_LOW = ['elite', 'high', 'medium', 'low'];

/**
 * The frame around the log in and sign up pages. On wide screens a panel beside the form
 * says what Bifrost rates you on, the four DORA levels, in the brand's own colours. The
 * forms themselves render in the outlet, unchanged.
 */
export function AuthLayout() {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-line-subtle bg-frame lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-spectrum" />
        {/* The mark, very large and faint, as the panel's only decoration. */}
        <BrandMark className="pointer-events-none absolute -right-24 -bottom-40 size-[34rem] opacity-[0.07]" />

        <p className="text-[13px] font-medium text-fg-subtle">DORA metrics from your CI</p>

        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-[-0.02em] text-fg">
            Know how fast and how safely your team ships.
          </h2>
          <p className="mt-3 text-fg-subtle">
            Every deployment your pipeline reports is rated on the four levels of the DORA research,
            so you can see where delivery stands and what to improve next.
          </p>

          <ul className="mt-10 space-y-4">
            {LEVELS_HIGH_TO_LOW.map((level) => (
              <li key={level} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className={cx('mt-1.5 h-3 w-1 shrink-0 rounded-full', LEVEL_STYLES[level].bg)}
                />
                <p className="text-sm">
                  <span className={cx('font-semibold', LEVEL_STYLES[level].text)}>
                    {DORA_LEVEL_LABELS[level]}
                  </span>{' '}
                  <span className="text-fg-subtle">{LEVEL_SUMMARIES[level]}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-fg-faint">
          Levels follow the 2024 Accelerate State of DevOps report.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col justify-center lg:min-h-0">
        <Outlet />
      </main>
    </div>
  );
}
