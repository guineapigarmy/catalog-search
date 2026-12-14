import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'

import { useProductFilters } from './useProductFilters'

function renderAt(query: string) {
  window.history.replaceState(null, '', query)
  return renderHook(() => useProductFilters()).result
}

it('starts from the query string', () => {
  const result = renderAt('/?search=copper&category=4&tags=6&tags=7&tags_match=all&page=2')

  expect(result.current.filters).toEqual({
    search: 'copper',
    categories: [4],
    tags: [6, 7],
    tagsMatch: 'all',
    page: 2,
  })
})

it('writes a change to the query string', () => {
  const result = renderAt('/')

  act(() => result.current.update({ tags: [6, 7], tagsMatch: 'all' }))

  expect(window.location.search).toBe('?tags=6&tags=7&tags_match=all')
})

it('goes back to page 1 when a filter changes', () => {
  const result = renderAt('/?page=3')

  act(() => result.current.update({ categories: [4] }))

  expect(result.current.filters.page).toBe(1)
  expect(window.location.search).toBe('?category=4')
})

it('keeps the page when an update changes nothing', () => {
  // The search box reports its text on mount; that must not reset ?page=.
  const result = renderAt('/?search=copper&page=3')
  const before = result.current.filters

  act(() => result.current.update({ search: 'copper' }))

  expect(result.current.filters).toBe(before)
  expect(window.location.search).toBe('?search=copper&page=3')
})

it('changes the page without touching the filters', () => {
  const result = renderAt('/?search=copper')

  act(() => result.current.setPage(2))

  expect(window.location.search).toBe('?search=copper&page=2')
})

it('reset clears the filters and the query string', () => {
  const result = renderAt('/?search=copper&category=4&tags_match=all&page=2')

  act(() => result.current.reset())

  expect(result.current.filters).toEqual({
    search: '',
    categories: [],
    tags: [],
    tagsMatch: 'any',
    page: 1,
  })
  expect(window.location.search).toBe('')
})

it('replaces the history entry, so typing does not fill the back button', () => {
  const result = renderAt('/')
  const entries = window.history.length

  act(() => result.current.update({ search: 'c' }))
  act(() => result.current.update({ search: 'co' }))

  expect(window.history.length).toBe(entries)
})
