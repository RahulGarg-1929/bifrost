// The title row at the top of every page: a heading, an optional line of description,
// and optional actions (buttons, links) on the right.
export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.65rem] leading-tight font-semibold tracking-[-0.02em] text-fg">
          {title}
        </h1>
        {description && <p className="mt-1.5 text-sm text-fg-subtle">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
