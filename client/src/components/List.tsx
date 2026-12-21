import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";

interface ListProps<T> {
  items: T[];
  keyExtractor: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  loading: boolean;
  loadingText?: string;
  emptyTitle: string;
  emptyMessage: string;
  pageSize?: number;
  variant?: "list" | "table";
  headers?: ReactNode;
}

function List<T>({
  items,
  keyExtractor,
  renderItem,
  loading,
  loadingText = "Loading...",
  emptyTitle,
  emptyMessage,
  pageSize = 5,
  variant = "list",
  headers,
}: ListProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(items.length / pageSize);
  const page = Math.min(currentPage, Math.max(totalPages, 1));

  const startIndex = (page - 1) * pageSize;
  const visibleItems = items.slice(startIndex, startIndex + pageSize);

  if (loading) {
    return <p className="empty-state">{loadingText}</p>;
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <h3>{emptyTitle}</h3>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      {variant === "table" ? (
        <div className="table-container">
          <table className="data-table">
            {headers && <thead>{headers}</thead>}

            <tbody>
              {visibleItems.map((item) => (
                <tr key={keyExtractor(item)}>{renderItem(item)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="tickets-list">
          {visibleItems.map((item) => (
            <div key={keyExtractor(item)}>{renderItem(item)}</div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="modal-actions pagination">
          <button
            type="button"
            className="secondary-button"
            disabled={page === 1}
            onClick={() => setCurrentPage(page - 1)}
          >
            <ChevronLeft size={15} />Previous
          </button>

          <span>
            Page {page} of {totalPages}
          </span>

          <button
            type="button"
            className="secondary-button"
            disabled={page === totalPages}
            onClick={() => setCurrentPage(page + 1)}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      )}
    </>
  );
}

export default List;