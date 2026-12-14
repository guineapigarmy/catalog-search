import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'

import { ApiError, EMPTY_FILTERS, PAGE_SIZE } from '@/lib/api'
import { page, product } from '@/test/fakeApi'

import { ProductResults } from './ProductResults'

function renderResults(props: Partial<ComponentProps<typeof ProductResults>> = {}) {
  const handlers = { onPageChange: vi.fn(), onClearFilters: vi.fn(), onRetry: vi.fn() }
  const view = render(
    <ProductResults
      filters={EMPTY_FILTERS}
      data={page([product()])}
      error={null}
      isPending={false}
      isStale={false}
      hasActiveFilters={false}
      adminUrl="http://localhost:8000/admin/"
      {...handlers}
      {...props}
    />,
  )
  return { ...handlers, ...view }
}

it('shows each product with its price, category and tags', () => {
  renderResults()

  expect(screen.getByText('200 A Outdoor Load Center, 40 Spaces')).toBeInTheDocument()
  expect(screen.getByText('$289.00')).toBeInTheDocument()
  expect(screen.getByText(/Breakers & Panels/)).toBeInTheDocument()
  expect(screen.getByText('outdoor')).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
})

it('adds a pager when there are more products than fit on a page', () => {
  renderResults({ data: page([product()], PAGE_SIZE + 1) })
  expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
})

it('shows placeholders while the first request is pending', () => {
  const { container } = renderResults({ data: undefined, isPending: true })

  expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
})

it('keeps the previous results on screen, marked busy, while new ones load', () => {
  renderResults({ isStale: true })

  expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByText('200 A Outdoor Load Center, 40 Spaces')).toBeInTheDocument()
})

it('tells an empty catalog apart from filters that match nothing', async () => {
  const { rerender, onClearFilters } = renderResults({ data: page([]) })
  expect(screen.getByText('No products yet')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'admin' })).toHaveAttribute(
    'href',
    'http://localhost:8000/admin/',
  )

  rerender(
    <ProductResults
      filters={EMPTY_FILTERS}
      data={page([])}
      error={null}
      isPending={false}
      isStale={false}
      hasActiveFilters
      adminUrl=""
      onPageChange={vi.fn()}
      onClearFilters={onClearFilters}
      onRetry={vi.fn()}
    />,
  )
  expect(screen.getByText('No products match these filters')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(onClearFilters).toHaveBeenCalledOnce()
})

it('names the filter the API rejected and offers to clear the filters', async () => {
  const { onClearFilters } = renderResults({
    error: new ApiError(400, { tags: ['9999 is not one of the available choices.'] }),
  })

  expect(screen.getByText('Some filters in the address are not valid')).toBeInTheDocument()
  expect(screen.getByText('Tags: 9999 is not one of the available choices.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(onClearFilters).toHaveBeenCalledOnce()
})

it('treats a 400 that names none of the filters as a plain failure', async () => {
  const { onRetry } = renderResults({ error: new ApiError(400, { detail: 'Bad Request' }) })

  expect(screen.getByText("Couldn't load products")).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalledOnce()
})

it('sends a page that no longer exists back to the first page', async () => {
  const { onPageChange } = renderResults({ error: new ApiError(404, { detail: 'Invalid page.' }) })

  expect(screen.getByText('That page of results no longer exists')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Go to the first page' }))
  expect(onPageChange).toHaveBeenCalledWith(1)
})

it('offers a retry when the request itself failed', () => {
  renderResults({ error: new TypeError('Failed to fetch') })

  expect(screen.getByText("Couldn't load products")).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
})
