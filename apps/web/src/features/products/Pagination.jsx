import { ChevronLeftIcon, ChevronRightIcon } from '../../components/ui/icons.jsx';
import styles from './Pagination.module.css';

/** @param {{ page: number, totalPages: number, onChange: (p: number) => void }} props */
export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <nav className={styles.nav} aria-label="Pagination">
      <button
        type="button"
        className={styles.btn}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeftIcon size={18} />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          className={styles.btn}
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          aria-label={`Page ${p}`}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        className={styles.btn}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRightIcon size={18} />
      </button>
    </nav>
  );
}
