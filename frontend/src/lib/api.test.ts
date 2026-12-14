import { describe, expect, it } from 'vitest'

import { jsonResponse, page, product, stubFetch } from '@/test/fakeApi'

import {
  ApiError,
  EMPTY_FILTERS,
  fetchProducts,
  fromSearchParams,
  toSearchParams,
  type ProductFilters,
} from './api'

const filters = (changes: Partial<ProductFilters>): ProductFilters => ({
  ...EMPTY_FILTERS,
  ...changes,
})
const parse = (query: string) => fromSearchParams(new URLSearchParams(query))

describe('toSearchParams', () => {
  it('leaves the defaults out', () => {
    expect(toSearchParams(EMPTY_FILTERS).toString()).toBe('')
  })

  it('repeats category and tags once per id', () => {
    const params = toSearchParams(filters({ categories: [1, 4], tags: [6, 7] }))
    expect(params.toString()).toBe('category=1&category=4&tags=6&tags=7')
  })

  it('trims the search text and drops it when blank', () => {
    expect(toSearchParams(filters({ search: '  copper wire ' })).get('search')).toBe('copper wire')
    expect(toSearchParams(filters({ search: '   ' })).has('search')).toBe(false)
  })

  it('sends tags_match only for "all"', () => {
    expect(toSearchParams(filters({ tagsMatch: 'any' })).has('tags_match')).toBe(false)
    expect(toSearchParams(filters({ tagsMatch: 'all' })).get('tags_match')).toBe('all')
  })

  it('sends the page only after the first', () => {
    expect(toSearchParams(filters({ page: 1 })).has('page')).toBe(false)
    expect(toSearchParams(filters({ page: 3 })).get('page')).toBe('3')
  })
})

describe('fromSearchParams', () => {
  it('reads every filter', () => {
    expect(parse('search=copper&category=4&tags=6&tags=7&tags_match=all&page=2')).toEqual({
      search: 'copper',
      categories: [4],
      tags: [6, 7],
      tagsMatch: 'all',
      page: 2,
    })
  })

  it('drops ids that cannot be valid', () => {
    const parsed = parse('category=abc&category=0&category=-3&category=1.5&category=4&tags=')
    expect(parsed.categories).toEqual([4])
    expect(parsed.tags).toEqual([])
  })

  it('falls back to "any" and page 1', () => {
    expect(parse('tags_match=some').tagsMatch).toBe('any')
    for (const value of ['abc', '0', '-2', '1.5']) {
      expect(parse(`page=${value}`).page).toBe(1)
    }
  })

  it('round-trips with toSearchParams', () => {
    const original = filters({
      search: 'pvc conduit',
      categories: [2],
      tags: [4, 6],
      tagsMatch: 'all',
      page: 2,
    })
    expect(fromSearchParams(toSearchParams(original))).toEqual(original)
  })
})

describe('fetchProducts', () => {
  it('requests the filtered list', async () => {
    const fetchMock = stubFetch(() => jsonResponse(page([product()])))

    const result = await fetchProducts(filters({ search: 'copper', tags: [6] }))

    expect(fetchMock.mock.calls[0][0]).toBe('/api/products/?search=copper&tags=6')
    expect(result.count).toBe(1)
  })

  it('throws the field errors of a 400', async () => {
    stubFetch(() => jsonResponse({ tags: ['Not a valid choice.'] }, 400))

    const error = await fetchProducts(EMPTY_FILTERS).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(400)
    expect((error as ApiError).fieldErrors).toEqual({ tags: ['Not a valid choice.'] })
  })

  it('keeps the status when the error body is not JSON', async () => {
    stubFetch(() => new Response('<h1>Server Error</h1>', { status: 500 }))

    const error = await fetchProducts(EMPTY_FILTERS).catch((caught: unknown) => caught)

    expect((error as ApiError).status).toBe(500)
    expect((error as ApiError).fieldErrors).toEqual({})
  })
})
