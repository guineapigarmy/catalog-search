import { useCallback, useEffect, useState } from 'react'

import { EMPTY_FILTERS, fromSearchParams, toSearchParams, type ProductFilters } from '@/lib/api'

type FilterChanges = Partial<Omit<ProductFilters, 'page'>>

/**
 * Filter state, kept in the query string so a filtered view survives a reload
 * and can be shared. replaceState keeps typing out of the back-button history.
 */
export function useProductFilters() {
  const [filters, setFilters] = useState<ProductFilters>(() =>
    fromSearchParams(new URLSearchParams(window.location.search)),
  )

  useEffect(() => {
    const query = toSearchParams(filters).toString()
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname)
  }, [filters])

  /** A real change goes back to page 1. */
  const update = useCallback(
    (changes: FilterChanges) =>
      setFilters((current) => {
        const next = { ...current, ...changes }
        const changed = (Object.keys(changes) as (keyof FilterChanges)[]).some(
          (key) => JSON.stringify(next[key]) !== JSON.stringify(current[key]),
        )
        return changed ? { ...next, page: 1 } : current
      }),
    [],
  )
  const setPage = useCallback((page: number) => setFilters((current) => ({ ...current, page })), [])
  const reset = useCallback(() => setFilters(EMPTY_FILTERS), [])

  return { filters, update, setPage, reset }
}
