import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ExternalLinkIcon, XIcon } from 'lucide-react'
import { useCallback, useState } from 'react'

import { ProductFilters } from '@/components/ProductFilters'
import { ProductResults } from '@/components/ProductResults'
import { SearchBox } from '@/components/SearchBox'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useProductFilters } from '@/hooks/useProductFilters'
import { fetchCategories, fetchProducts, fetchTags } from '@/lib/api'

const ADMIN_URL = import.meta.env.VITE_ADMIN_URL ?? 'http://localhost:8000/admin/'

export default function App() {
  const { filters, update, setPage, reset } = useProductFilters()
  // Changing it remounts the search box, which is how "Clear filters" empties it.
  const [searchBoxKey, setSearchBoxKey] = useState(0)

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  })
  const tags = useQuery({
    queryKey: ['tags'],
    queryFn: ({ signal }) => fetchTags(signal),
  })
  const products = useQuery({
    queryKey: ['products', filters],
    // The signal cancels a request whose filters changed before it came back.
    queryFn: ({ signal }) => fetchProducts(filters, signal),
    placeholderData: keepPreviousData,
  })

  const activeFilterCount =
    (filters.search.trim() ? 1 : 0) + filters.categories.length + filters.tags.length

  const retryFacets = () => {
    if (categories.isError) void categories.refetch()
    if (tags.isError) void tags.refetch()
  }
  const handleSearch = useCallback((search: string) => update({ search }), [update])
  // The pager is at the bottom, so scroll the new page into view.
  const changePage = useCallback(
    (page: number) => {
      setPage(page)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [setPage],
  )
  const clearFilters = useCallback(() => {
    reset()
    setSearchBoxKey((key) => key + 1)
  }, [reset])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Product catalog</h1>
          <p className="text-sm text-muted-foreground">
            Search descriptions and filter by category and tags. Filters combine.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={ADMIN_URL}>
            Manage data in the admin
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        </Button>
      </header>

      <div className="grid gap-8 md:grid-cols-[240px_1fr]">
        <aside className="space-y-4">
          <div className="flex h-8 items-center justify-between">
            <h2 className="font-medium">
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1.5 text-muted-foreground">({activeFilterCount})</span>
              )}
            </h2>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <XIcon data-icon="inline-start" />
                Clear filters
              </Button>
            )}
          </div>
          <Separator />
          <ProductFilters
            filters={filters}
            categories={categories.data}
            tags={tags.data}
            // While a retry runs, show the skeleton.
            failed={{
              categories: categories.isError && !categories.isFetching,
              tags: tags.isError && !tags.isFetching,
            }}
            onRetry={retryFacets}
            onChange={update}
          />
        </aside>

        <main className="min-w-0 space-y-4">
          <SearchBox key={searchBoxKey} initialValue={filters.search} onSearch={handleSearch} />
          <p className="h-5 text-sm text-muted-foreground" aria-live="polite">
            {products.data &&
              !products.error &&
              `${products.data.count} ${products.data.count === 1 ? 'product' : 'products'}`}
          </p>
          <ProductResults
            filters={filters}
            data={products.data}
            error={products.error}
            isPending={products.isPending}
            isStale={products.isPlaceholderData}
            hasActiveFilters={activeFilterCount > 0}
            adminUrl={ADMIN_URL}
            onPageChange={changePage}
            onClearFilters={clearFilters}
            onRetry={() => products.refetch()}
          />
        </main>
      </div>
    </div>
  )
}
