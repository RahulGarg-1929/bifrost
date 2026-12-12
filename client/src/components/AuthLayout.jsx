import { Outlet } from 'react-router';
import { BridgeHero } from '../pages/home/BridgeHero.jsx';
import { BrandMark } from './BrandMark.jsx';

/**
 * The frame around the log in and sign up pages. On wide screens a panel beside the form
 * shows what Bifrost does with the demo's real deployments on the bridge. The
 * forms themselves render in the outlet, unchanged.
 */
export function AuthLayout() {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-line-subtle bg-frame lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-aurora opacity-70"
        />

        <p className="relative flex items-center gap-2 font-display text-[15px] font-bold text-fg">
          <BrandMark className="size-6" />
          Bifrost
        </p>

        <div className="relative max-w-xl">
          <h2 className="text-3xl leading-tight font-bold text-fg">
            Know how fast and how safely your team ships.
          </h2>
          <p className="mt-3 text-fg-subtle">
            Every deployment your pipeline reports is rated on the four levels of the DORA research,
            so you can see where delivery stands and what to improve next.
          </p>

          {/* The demo's real last 30 days, the same bridge as the front page. */}
          <div className="mt-10">
            <BridgeHero />
          </div>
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
