import { IconArrowRight, IconChevronRight, IconMoodEmpty, IconSearch, IconX } from '@tabler/icons-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { DynamicIcon } from '@/components/common/dynamic-icon';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories, useProducts } from '@/features/catalog/api';
import { ProductImage } from '@/features/catalog/components/product-card';
import { categoryHome } from '@/features/catalog/sections';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useLocalized } from '@/lib/i18n';
import type { Category, Product } from '@/types/api';

/** Product names shown per category before "View all". */
const PICKS = 8;

function matches(p: Product, needle: string) {
  return [p.name.en, p.name.hi, p.shortDescription?.en, p.shortDescription?.hi, p.category.name.en, p.category.name.hi, ...(p.tags ?? [])].some((v) =>
    v?.toLowerCase().includes(needle),
  );
}

/**
 * The phone tab bar's Search: a search box on top, and until something is typed, product names
 * grouped by category (PVC cards, business works, wedding & invitations…) to tap straight into.
 */
export default function SearchPage() {
  const { t } = useTranslation();
  const l = useLocalized();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  useDocumentTitle(t('search.title'));

  const { data: categories } = useCategories();
  const { data: products, isLoading, error, refetch } = useProducts();

  const needle = search.trim().toLowerCase();
  const results = useMemo(() => (needle ? (products ?? []).filter((p) => matches(p, needle)) : []), [products, needle]);
  // Catalogue order; categories with nothing to show are left out.
  const groups = useMemo(
    () =>
      (categories ?? [])
        .map((c) => ({ category: c, items: (products ?? []).filter((p) => p.category.slug === c.slug) }))
        .filter((g) => g.items.length > 0),
    [categories, products],
  );

  const setQuery = (value: string) => {
    setSearch(value);
    setParams(value.trim() ? { q: value.trim() } : {}, { replace: true });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setQuery(search);
    // Put the keyboard away so the results are in view.
    inputRef.current?.blur();
  };

  return (
    <div>
      {/* Stays under the header while the list scrolls. */}
      <div className="sticky top-[var(--header-h,4rem)] z-30 border-b bg-background/90 backdrop-blur-xl">
        <form role="search" onSubmit={onSubmit} className="container-page flex max-w-3xl gap-2 py-3">
          <div className="relative flex-1">
            <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              autoFocus={!search}
              value={search}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('common.search')}
              className="h-12 w-full rounded-xl border bg-card pr-11 pl-11 text-base outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={t('common.clear')}
              >
                <IconX className="size-4" />
              </button>
            )}
          </div>
          <Button type="submit" size="lg" variant="brand" className="h-12 px-5">
            {t('common.search')}
          </Button>
        </form>
      </div>

      <div className="container-page max-w-3xl space-y-8 py-6 sm:py-8">
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : needle ? (
          results.length > 0 ? (
            <section>
              <p className="mb-3 text-sm text-muted-foreground">
                {t('products.resultsFor', { q: search.trim() })} · {t('products.count', { count: results.length })}
              </p>
              <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                {results.map((p) => (
                  <li key={p._id}>
                    <Link to={`/products/${p.slug}`} className="flex items-center gap-3 p-3 transition-colors hover:bg-secondary active:bg-secondary">
                      <span className="size-12 shrink-0 overflow-hidden rounded-lg bg-secondary [&_svg]:size-6">
                        <ProductImage product={p} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-foreground">{l(p.name)}</span>
                        <span className="block truncate text-xs text-muted-foreground">{l(p.category.name)}</span>
                      </span>
                      <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <EmptyState icon={<IconMoodEmpty />} title={t('search.noResults', { q: search.trim() })} description={t('search.noResultsHint')} />
          )
        ) : (
          <>
            <h1 className="text-lg font-bold text-brand-navy">{t('search.recommended')}</h1>
            {groups.map(({ category, items }) => (
              <PickGroup key={category._id} category={category} items={items} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function PickGroup({ category, items }: { category: Category; items: Product[] }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <section aria-label={l(category.name)}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <DynamicIcon name={category.icon} className="size-[18px]" />
        </span>
        <h2 className="min-w-0 flex-1 truncate font-semibold text-foreground">{l(category.name)}</h2>
        <Link to={categoryHome(category.slug)} className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {t('common.viewAll')} <IconArrowRight className="size-4" />
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.slice(0, PICKS).map((p) => (
          <Link
            key={p._id}
            to={`/products/${p.slug}`}
            className="rounded-full border bg-card px-3.5 py-2 text-sm font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:text-primary active:scale-[0.98]"
          >
            {l(p.name)}
          </Link>
        ))}
      </div>
    </section>
  );
}
