import { useEffect, useMemo, useState } from 'react';

export const TOPIC_PAGE_SIZE = 30;

export function useListPagination<T>(items: T[], resetKey: string | number, pageSize = TOPIC_PAGE_SIZE) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  return useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const showingFrom = items.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const showingTo = Math.min(currentPage * pageSize, items.length);

    return {
      pageItems,
      currentPage,
      totalPages,
      setPage,
      showingFrom,
      showingTo,
      total: items.length,
    };
  }, [items, page, pageSize]);
}

type ListPaginationProps = {
  currentPage: number;
  totalPages: number;
  showingFrom: number;
  showingTo: number;
  total: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
};

export default function ListPagination({
  currentPage,
  totalPages,
  showingFrom,
  showingTo,
  total,
  itemLabel = 'items',
  onPageChange,
}: ListPaginationProps) {
  if (total === 0) return null;

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (pageNumber) => {
      if (totalPages <= 7) return true;
      return (
        pageNumber === 1 ||
        pageNumber === totalPages ||
        Math.abs(pageNumber - currentPage) <= 1
      );
    }
  );

  return (
    <footer className="ex-pagination">
      <p>
        Showing {showingFrom} to {showingTo} of {total} {itemLabel}
      </p>
      <div className="ex-pages">
        <button
          type="button"
          className="ex-page-btn"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        >
          ‹
        </button>
        {pageNumbers.map((pageNumber, index, arr) => {
          const prev = arr[index - 1];
          const showEllipsis = prev != null && pageNumber - prev > 1;
          return (
            <span key={pageNumber} className="ex-page-group">
              {showEllipsis ? <span className="ex-ellipsis">…</span> : null}
              <button
                type="button"
                className={pageNumber === currentPage ? 'ex-page-btn active' : 'ex-page-btn'}
                onClick={() => onPageChange(pageNumber)}
              >
                {pageNumber}
              </button>
            </span>
          );
        })}
        <button
          type="button"
          className="ex-page-btn"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        >
          ›
        </button>
      </div>
    </footer>
  );
}
