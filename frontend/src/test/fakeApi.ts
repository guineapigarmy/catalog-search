import { vi } from 'vitest'

import type { Facet, Page, Product } from '@/lib/api'

export const categories: Facet[] = [
  { id: 1, name: 'Wire & Cable', product_count: 5 },
  { id: 4, name: 'Breakers & Panels', product_count: 3 },
]

export const tags: Facet[] = [
  { id: 1, name: 'copper', product_count: 5 },
  { id: 6, name: 'outdoor', product_count: 10 },
  { id: 7, name: 'weatherproof', product_count: 7 },
]

export function product(changes: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: '200 A Outdoor Load Center, 40 Spaces',
    sku: 'PNL-200-OD',
    description: 'Outdoor load center with a copper bus.',
    price: '289.00',
    category: { id: 4, name: 'Breakers & Panels' },
    tags: [
      { id: 1, name: 'copper' },
      { id: 6, name: 'outdoor' },
    ],
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...changes,
  }
}

export function page(results: Product[], count = results.length): Page<Product> {
  return { count, next: null, previous: null, results }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Replaces fetch for one test. `respond` gets the requested path and query. */
export function stubFetch(respond: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => respond(String(input)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Serves the two filter lists, and `products` for every product request. */
export function stubApi(
  products: (url: string) => Response = () => jsonResponse(page([product()])),
) {
  return stubFetch((url) => {
    if (url.startsWith('/api/categories/')) return jsonResponse(categories)
    if (url.startsWith('/api/tags/')) return jsonResponse(tags)
    return products(url)
  })
}
