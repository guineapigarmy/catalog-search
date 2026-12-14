import { AlertCircleIcon, PackageSearchIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Pagination } from '@/components/Pagination'
import { ProductCard } from '@/components/ProductCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, type Page, type Product, type ProductFilters } from '@/lib/api'

type Props = {
  filters: ProductFilters
  data: Page<Product> | undefined
  error: Error | null
  isPending: boolean
  isStale: boolean // still showing the previous results while new ones load
  hasActiveFilters: boolean
  adminUrl: string
  onPageChange: (page: number) => void
  onClearFilters: () => void
  onRetry: () => void
}

const PARAM_LABELS: Record<string, string> = {
  search: 'Search',
  category: 'Category',
  tags: 'Tags',
  tags_match: 'Tag matching',
}

function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
      <PackageSearchIcon className="size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      <div className="text-sm text-muted-foreground">{children}</div>
    </div>
  )
}

function ErrorState({
  error,
  onRetry,
  onClearFilters,
  onFirstPage,
}: {
  error: Error
  onRetry: () => void
  onClearFilters: () => void
  onFirstPage: () => void
}) {
  const apiError = error instanceof ApiError ? error : null
  // A 400 can also come from Django refusing the Host header; only errors that
  // name one of our parameters mean bad filters.
  const fieldErrors = Object.entries(apiError?.fieldErrors ?? {}).filter(([param]) =>
    Object.hasOwn(PARAM_LABELS, param),
  )

  let title = "Couldn't load products"
  let action = (
    <Button size="sm" variant="outline" onClick={onRetry}>
      Try again
    </Button>
  )
  if (apiError?.status === 400 && fieldErrors.length > 0) {
    title = 'Some filters in the address are not valid'
    action = (
      <Button size="sm" variant="outline" onClick={onClearFilters}>
        Clear filters
      </Button>
    )
  } else if (apiError?.status === 404) {
    title = 'That page of results no longer exists'
    action = (
      <Button size="sm" variant="outline" onClick={onFirstPage}>
        Go to the first page
      </Button>
    )
  }

  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="space-y-3">
        {fieldErrors.length > 0 && (
          <ul className="list-disc pl-4">
            {fieldErrors.map(([param, messages]) => (
              <li key={param}>
                {/* DRF sends a list per field; a plain string works too. */}
                {PARAM_LABELS[param]}: {[messages].flat().join(' ')}
              </li>
            ))}
          </ul>
        )}
        {action}
      </AlertDescription>
    </Alert>
  )
}

export function ProductResults({
  filters,
  data,
  error,
  isPending,
  isStale,
  hasActiveFilters,
  adminUrl,
  onPageChange,
  onClearFilters,
  onRetry,
}: Props) {
  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={onRetry}
        onClearFilters={onClearFilters}
        onFirstPage={() => onPageChange(1)}
      />
    )
  }

  if (isPending || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    )
  }

  if (data.count === 0) {
    return hasActiveFilters ? (
      <EmptyState title="No products match these filters">
        <p>Try fewer words, another category, or “Match any” for tags.</p>
        <Button className="mt-3" size="sm" variant="outline" onClick={onClearFilters}>
          Clear filters
        </Button>
      </EmptyState>
    ) : (
      <EmptyState title="No products yet">
        <p>
          Add some in the{' '}
          <a className="underline" href={adminUrl}>
            admin
          </a>
          , or load the sample data with <code>make seed</code>.
        </p>
      </EmptyState>
    )
  }

  return (
    <div className="space-y-6">
      <ul
        className="grid gap-4 transition-opacity data-[stale=true]:opacity-60 sm:grid-cols-2 xl:grid-cols-3"
        data-stale={isStale}
        aria-busy={isStale}
      >
        {data.results.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} selectedTagIds={filters.tags} />
          </li>
        ))}
      </ul>
      <Pagination page={filters.page} count={data.count} onPageChange={onPageChange} />
    </div>
  )
}
