import { Button } from './ui/index.js';

/** "Page 2 of 28 · 554 deployments" with Previous and Next. `meta` comes from the API. */
export function Pagination({ meta, noun, onPageChange, isLoading = false }) {
  if (!meta || meta.total === 0) return null;
  const { page, totalPages, total } = meta;

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-4">
      <p className="text-sm text-slate-600">
        Page {page} of {totalPages} · {total} {noun}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1 || isLoading}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages || isLoading}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
