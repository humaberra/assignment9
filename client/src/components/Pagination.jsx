// Previous / next page controls, built from the X-Total-Count header
export default function Pagination({ page, total, pageSize, onChange, disabled }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="pagination">
      <button
        type="button"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        ‹ Previous
      </button>
      <span>
        Page {page} of {totalPages} ({total} {total === 1 ? 'book' : 'books'})
      </span>
      <button
        type="button"
        disabled={disabled || page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next ›
      </button>
    </div>
  );
}