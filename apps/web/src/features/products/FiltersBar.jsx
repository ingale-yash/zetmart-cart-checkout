import { useCategories } from '../../hooks/useProducts.js';
import styles from './FiltersBar.module.css';

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Top rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest first' },
];

/**
 * Category chips + sort selector.
 * @param {{ category?: string, sort: string, onCategoryChange: (c?: string) => void,
 *   onSortChange: (s: string) => void }} props
 */
export function FiltersBar({ category, sort, onCategoryChange, onSortChange }) {
  const { data: categories = [] } = useCategories();
  const total = categories.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className={styles.bar}>
      <div className={styles.chips} role="group" aria-label="Filter by category">
        <button
          type="button"
          className={styles.chip}
          aria-pressed={!category}
          onClick={() => onCategoryChange(undefined)}
        >
          All {total ? <span className={styles.count}>{total}</span> : null}
        </button>
        {categories.map((c) => (
          <button
            key={c.name}
            type="button"
            className={styles.chip}
            aria-pressed={category === c.name}
            onClick={() => onCategoryChange(c.name)}
          >
            {c.name} <span className={styles.count}>{c.count}</span>
          </button>
        ))}
      </div>
      <label className={styles.sort}>
        <span>Sort by</span>
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          data-testid="sort-select"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
