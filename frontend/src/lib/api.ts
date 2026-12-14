// Relative /api/ URLs; Vite proxies them to the backend (vite.config.ts).

export type Ref = { id: number; name: string }

export type Facet = Ref & { product_count: number }

export type Product = {
  id: number
  name: string
  sku: string
  description: string
  price: string // DRF sends decimals as strings to keep precision
  category: Ref
  tags: Ref[]
  created_at: string
  updated_at: string
}

export type Page<T> = {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type TagMatch = 'any' | 'all'

export type ProductFilters = {
  search: string
  categories: number[]
  tags: number[]
  tagsMatch: TagMatch
  page: number
}

export const PAGE_SIZE = 12 // matches REST_FRAMEWORK["PAGE_SIZE"] in the backend

export const EMPTY_FILTERS: ProductFilters = {
  search: '',
  categories: [],
  tags: [],
  tagsMatch: 'any',
  page: 1,
}

/** A 400 carries the field errors in its body. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, body: unknown) {
    super(`Request failed with status ${status}`)
    this.status = status
    this.fieldErrors =
      status === 400 && body && typeof body === 'object' ? (body as Record<string, string[]>) : {}
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    throw new ApiError(response.status, body)
  }
  return response.json() as Promise<T>
}

/** Used for both the API request and the page's own URL. Defaults are left out. */
export function toSearchParams(filters: ProductFilters): URLSearchParams {
  const params = new URLSearchParams()
  const search = filters.search.trim()
  if (search) params.set('search', search)
  for (const id of filters.categories) params.append('category', String(id))
  for (const id of filters.tags) params.append('tags', String(id))
  // Kept with fewer than two tags too, so "all" survives a reload.
  if (filters.tagsMatch !== 'any') params.set('tags_match', filters.tagsMatch)
  if (filters.page > 1) params.set('page', String(filters.page))
  return params
}

/** Drops values that can't be valid, like ?category=abc. */
export function fromSearchParams(params: URLSearchParams): ProductFilters {
  const ids = (name: string) =>
    params
      .getAll(name)
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0)
  const page = Number(params.get('page'))
  return {
    search: params.get('search') ?? '',
    categories: ids('category'),
    tags: ids('tags'),
    tagsMatch: params.get('tags_match') === 'all' ? 'all' : 'any',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

export function fetchProducts(filters: ProductFilters, signal?: AbortSignal) {
  return getJson<Page<Product>>(`/api/products/?${toSearchParams(filters)}`, signal)
}

export function fetchCategories(signal?: AbortSignal) {
  return getJson<Facet[]>('/api/categories/', signal)
}

export function fetchTags(signal?: AbortSignal) {
  return getJson<Facet[]>('/api/tags/', signal)
}
