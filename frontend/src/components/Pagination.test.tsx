import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { PAGE_SIZE } from '@/lib/api'

import { Pagination } from './Pagination'

const THREE_PAGES = PAGE_SIZE * 2 + 1

it('renders nothing when everything fits on one page', () => {
  const { container } = render(<Pagination page={1} count={PAGE_SIZE} onPageChange={vi.fn()} />)
  expect(container).toBeEmptyDOMElement()
})

it('counts a partly filled last page', () => {
  render(<Pagination page={1} count={THREE_PAGES} onPageChange={vi.fn()} />)
  expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
})

it('disables Previous on the first page and Next on the last', () => {
  const { rerender } = render(<Pagination page={1} count={THREE_PAGES} onPageChange={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

  rerender(<Pagination page={3} count={THREE_PAGES} onPageChange={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
})

it('asks for the neighbouring page', async () => {
  const onPageChange = vi.fn()
  render(<Pagination page={2} count={THREE_PAGES} onPageChange={onPageChange} />)

  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await userEvent.click(screen.getByRole('button', { name: 'Previous' }))

  expect(onPageChange.mock.calls).toEqual([[3], [1]])
})
