import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { PAGE_SIZE } from '@/lib/api'
import { jsonResponse, page, product, stubApi } from '@/test/fakeApi'

import App from './App'

/** The whole page at `address`, against the fake API. */
function renderAt(address: string) {
  window.history.replaceState(null, '', address)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
}

const productRequests = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/api/products/'))

it('restores the filters in the address and requests them', async () => {
  const fetchMock = stubApi()
  renderAt('/?search=copper&category=4&tags=6&tags_match=all')

  expect(await screen.findByText('1 product')).toBeInTheDocument()
  expect(productRequests(fetchMock)).toEqual([
    '/api/products/?search=copper&category=4&tags=6&tags_match=all',
  ])
  expect(screen.getByRole('searchbox')).toHaveValue('copper')
  expect(screen.getByRole('checkbox', { name: 'Breakers & Panels' })).toBeChecked()
  expect(screen.getByRole('button', { name: /^outdoor/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('radio', { name: 'Match all' })).toBeChecked()
})

it('combines a new filter with the ones already set and returns to page 1', async () => {
  const fetchMock = stubApi(() => jsonResponse(page([product()], PAGE_SIZE * 3)))
  renderAt('/?search=copper&page=2')

  await userEvent.click(await screen.findByRole('checkbox', { name: 'Wire & Cable' }))

  await waitFor(() =>
    expect(productRequests(fetchMock)).toEqual([
      '/api/products/?search=copper&page=2',
      '/api/products/?search=copper&category=1',
    ]),
  )
  expect(window.location.search).toBe('?search=copper&category=1')
})

it('searches once the user stops typing', async () => {
  const fetchMock = stubApi()
  renderAt('/')

  await userEvent.type(screen.getByRole('searchbox'), 'pvc')

  await waitFor(() => expect(productRequests(fetchMock)).toContain('/api/products/?search=pvc'))
  expect(productRequests(fetchMock)).not.toContain('/api/products/?search=p')
  expect(window.location.search).toBe('?search=pvc')
})

it('moves to the next page', async () => {
  const fetchMock = stubApi(() => jsonResponse(page([product()], PAGE_SIZE + 1)))
  renderAt('/?tags=6')

  await userEvent.click(await screen.findByRole('button', { name: 'Next' }))

  await waitFor(() => expect(productRequests(fetchMock)).toContain('/api/products/?tags=6&page=2'))
  expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
})

it('clears every filter, the search box included', async () => {
  const fetchMock = stubApi()
  renderAt('/?search=copper&category=4&tags=6')
  expect(await screen.findByText('Filters')).toHaveTextContent('Filters(3)')

  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

  await waitFor(() => expect(productRequests(fetchMock)).toContain('/api/products/?'))
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(screen.getByRole('checkbox', { name: 'Breakers & Panels' })).not.toBeChecked()
  expect(window.location.search).toBe('')
})

it('explains a filter the API rejected', async () => {
  stubApi(() => jsonResponse({ tags: ['9999 is not one of the available choices.'] }, 400))
  renderAt('/?tags=9999')

  expect(await screen.findByText('Some filters in the address are not valid')).toBeInTheDocument()
  expect(screen.queryByText(/\d+ products?$/)).not.toBeInTheDocument()
})
