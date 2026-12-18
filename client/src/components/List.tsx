import type { ReactNode } from "react";

interface ListProps<T> {
  items: T[];
  keyExtractor: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  loading: boolean;
  loadingText?: string;
  emptyTitle: string;
  emptyMessage: string;
}

function List<T>({
  items,
  keyExtractor,
  renderItem,
  loading,
  loadingText = "Loading...",
  emptyTitle,
  emptyMessage,
}: ListProps<T>) {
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
    <div className="tickets-list">
      {items.map((item) => (
        <div key={keyExtractor(item)}>
          {renderItem(item)}
        </div>
      ))}
    </div>
  );
}

export default List;
