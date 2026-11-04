import { IconMoodEmpty, IconSearch, IconX } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router';
import { DynamicIcon } from '@/components/common/dynamic-icon';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories, useProducts } from '@/features/catalog/api';
import { PRODUCT_GRID } from '@/features/catalog/components/infinite-product-grid';
import { ProductCard } from '@/features/catalog/components/product-card';
import { categoryHome, SCHOOL_CATEGORIES } from '@/features/catalog/sections';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useLocalized } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Category, Product } from '@/types/api';

const sectionId = (slug: string) => `cat-${slug}`;

function scrollToCategory(slug: string) {
  document.getElementById(sectionId(slug))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** The category row currently under the sticky bar, for highlighting its pill. */
function useActiveSection(slugs: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = slugs.map((s) => document.getElementById(sectionId(s))).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace('cat-', ''));
      },
      // A band just below the sticky bars (header + this jump bar).
      { rootMargin: `-${Math.round(headerH + 76)}px 0px -55% 0px` },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [slugs]);
  return active;
}

function matches(p: Product, needle: string) {
  return [p.name.en, p.name.hi, p.shortDescription?.en, p.shortDescription?.hi, ...(p.tags ?? [])].some((v) => v?.toLowerCase().includes(needle));
}

export default function ProductsPage() {
  const { t } = useTranslation();
  const l = useLocalized();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  useDocumentTitle(t('seo.productsTitle'), { description: t('seo.productsDesc') });

  const { data: allCategories } = useCategories();
  const { data: products, isLoading, error, refetch } = useProducts();
  const categories = useMemo(() => allCategories?.filter((c) => !SCHOOL_CATEGORIES.includes(c.slug)) ?? [], [allCategories]);

  // Rows in catalogue order, each with every product of that category (search narrows them).
  const needle = search.trim().toLowerCase();
  const rows = useMemo(() => {
    const list = needle ? (products ?? []).filter((p) => matches(p, needle)) : (products ?? []);
    return categories
      .map((c) => ({ category: c, items: list.filter((p) => p.category.slug === c.slug) }))
      .filter((r) => r.items.length > 0);
  }, [categories, products, needle]);
  const slugs = useMemo(() => rows.map((r) => r.category.slug), [rows]);
  const active = useActiveSection(slugs);
  // Keep the lit pill in view as the page scrolls past rows (the bar scrolls sideways on phones).
  useEffect(() => {
    if (active) document.querySelector(`[data-cat="${active}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [active]);
  const found = rows.reduce((n, r) => n + r.items.length, 0);

  // Old links like /products?category=photo-printing land on that row.
  const linked = params.get('category');
  useEffect(() => {
    if (linked && slugs.includes(linked)) requestAnimationFrame(() => scrollToCategory(linked));
  }, [linked, slugs]);

  const setQuery = (value: string) => {
    setSearch(value);
    const next = new URLSearchParams(params);
    if (value.trim()) next.set('q', value.trim());
    else next.delete('q');
    next.delete('category');
    setParams(next, { replace: true });
  };

  // Old links (banners, bookmarks) to the school range go to For Institutions.
  if (linked && SCHOOL_CATEGORIES.includes(linked)) return <Navigate to={categoryHome(linked)} replace />;

  return (
    <div>
      {/* Just the catalogue: a title, the count and a search. Marketing lives on the home page. */}
      <section className="container-page flex flex-col gap-3 pt-5 pb-4 sm:flex-row sm:items-end sm:justify-between sm:pt-8 sm:pb-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy sm:text-3xl">{t('nav.products')}</h1>
          {products && <p className="mt-0.5 text-sm text-muted-foreground">{t('products.count', { count: products.length })}</p>}
        </div>
        <div className="relative w-full sm:max-w-sm">
          <IconSearch className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            id="product-search"
            // The header search icon opens this page at #search with the cursor here.
            autoFocus={location.hash === '#search'}
            value={search}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('products.searchPlaceholder')}
            aria-label={t('common.search')}
            className="h-11 w-full rounded-xl border bg-card pr-11 pl-11 text-base outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={t('common.clear')}
            >
              <IconX className="size-4" />
            </button>
          )}
        </div>
      </section>

      {/* Sticky jump bar: one pill per category row, lit for the row on screen. */}
      {rows.length > 1 && (
        <div className="sticky top-[var(--header-h,4rem)] z-30 border-b bg-background/90 backdrop-blur-xl">
          <nav className="container-page scrollbar-none flex gap-2 overflow-x-auto py-3" aria-label={t('products.browseCategories')}>
            {rows.map(({ category: c, items }) => (
              <button
                key={c._id}
                type="button"
                data-cat={c.slug}
                onClick={() => scrollToCategory(c.slug)}
                aria-current={active === c.slug ? 'true' : undefined}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-2 rounded-full bg-muted px-4 text-sm font-semibold transition-colors',
                  active === c.slug ? 'border-brand-navy bg-brand-navy text-white' : 'bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                <DynamicIcon name={c.icon} className="size-4" />
                {l(c.name)}
                <span className={cn('rounded-full px-1.5 text-xs tabular-nums', active === c.slug ? 'bg-white/20' : 'bg-muted')}>{/* While searching, how many match in this category. */}{items.length}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      <div className="container-page space-y-10 pt-6 pb-12 sm:pt-8 lg:space-y-12">
        {needle && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {t('products.resultsFor', { q: search.trim() })} · {t('products.count', { count: found })}
            <button type="button" onClick={() => setQuery('')} className="flex items-center gap-1 rounded-full bg-muted px-3 py-1 font-medium hover:text-foreground">
              <IconX className="size-3.5" /> {t('products.clearFilters')}
            </button>
          </div>
        )}

        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-60" />
            <div className={PRODUCT_GRID}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
              ))}
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed">
            <EmptyState icon={<IconMoodEmpty />} title={t('products.empty')} />
            {needle && (
              <div className="flex justify-center pb-10">
                <Button variant="outline" onClick={() => setQuery('')}>
                  <IconX /> {t('products.clearFilters')}
                </Button>
              </div>
            )}
          </div>
        ) : (
          rows.map(({ category, items }) => <CategoryRow key={category._id} category={category} items={items} />)
        )}
      </div>

    </div>
  );
}

function CategoryRow({ category, items }: { category: Category; items: Product[] }) {
  const l = useLocalized();
  return (
    <section id={sectionId(category.slug)} className="scroll-mt-[calc(var(--header-h,4rem)+4.5rem)]" aria-labelledby={`${sectionId(category.slug)}-title`}>
      <div className="mb-4 flex items-center gap-3 sm:mb-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <DynamicIcon name={category.icon} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${sectionId(category.slug)}-title`} className="flex flex-wrap items-center gap-2 text-lg font-bold text-brand-navy sm:text-xl">
            {l(category.name)}
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold text-muted-foreground tabular-nums">{items.length}</span>
          </h2>
          {l(category.description) && <p className="mt-0.5 text-sm text-muted-foreground">{l(category.description)}</p>}
        </div>
      </div>
      <div className={PRODUCT_GRID}>
        {items.map((p) => (
          <ProductCard key={p._id} product={p} section="retail" />
        ))}
      </div>
    </section>
  );
}
