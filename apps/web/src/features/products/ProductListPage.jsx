import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../../hooks/useProducts.js';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { FiltersBar, SORT_OPTIONS } from './FiltersBar.jsx';
import { Pagination } from './Pagination.jsx';
import { ProductCard } from './ProductCard.jsx';
import styles from './ProductListPage.module.css';

const PAGE_SIZE = 12;
const SORTS = new Set(SORT_OPTIONS.map((o) => o.value));

function useCatalogParams() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);
  const sortParam = params.get('sort');
  const state = {
    search: params.get('search') ?? undefined,
    category: params.get('category') ?? undefined,
    sort: sortParam && SORTS.has(sortParam) ? sortParam : 'relevance',
    page,
  };

  /** Update URL params; any filter change resets to page 1. */
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (
        v === undefined ||
        v === '' ||
        (k === 'sort' && v === 'relevance') ||
        (k === 'page' && v === 1)
      ) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };
  return [state, update];
}

function GridSkeleton() {
  return (
    <div className={styles.grid} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="card" style={{ padding: 16 }}>
          <Skeleton height={180} />
          <Skeleton height={14} width="60%" className={styles.sk} />
          <Skeleton height={18} className={styles.sk} />
          <Skeleton height={18} width="40%" className={styles.sk} />
        </div>
      ))}
    </div>
  );
}

export default function ProductListPage() {
  const [{ search, category, sort, page }, update] = useCatalogParams();
  const { data, isPending, isError, isPlaceholderData, refetch } = useProducts({
    search,
    category,
    sort,
    page,
    limit: PAGE_SIZE,
  });
  useDocumentTitle(search ? `Search: ${search}` : (category ?? 'Shop industrial supplies'));

  const showHero = !search && !category && page === 1;

  return (
    <div className="container page">
      {showHero ? (
        <section className={styles.hero}>
          <p className={`${styles.kicker} mono`}>Built for makers &amp; manufacturers</p>
          <h1 className={styles.heroTitle}>
            Tools, components &amp; safety gear, <span>delivered to the shop floor.</span>
          </h1>
          <p className={styles.heroText}>
            Genuine-spec power tools, precision hand tools, fasteners and electronics. Live stock,
            GST invoices, and free shipping over ₹5,000.
          </p>
        </section>
      ) : (
        <h1 className="page-title">
          {search ? (
            <>
              Results for <span className={styles.term}>“{search}”</span>
            </>
          ) : (
            (category ?? 'All products')
          )}
        </h1>
      )}

      <FiltersBar
        category={category}
        sort={sort}
        onCategoryChange={(c) => update({ category: c })}
        onSortChange={(s) => update({ sort: s })}
      />

      {isPending ? (
        <GridSkeleton />
      ) : isError ? (
        <StatusView
          tone="error"
          title="We couldn't load products"
          description="Please check your connection and try again."
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      ) : data.items.length === 0 ? (
        <StatusView
          title="No products found"
          description="Try a different search term or clear the filters."
          action={{ label: 'Clear filters', to: '/products' }}
        />
      ) : (
        <>
          <p className={styles.resultCount} aria-live="polite">
            Showing {data.items.length} of {data.pagination.total} product
            {data.pagination.total === 1 ? '' : 's'}
          </p>
          <div
            className={styles.grid}
            style={{ opacity: isPlaceholderData ? 0.6 : 1 }}
            data-testid="product-grid"
          >
            {data.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            onChange={(p) => {
              update({ page: p });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}
