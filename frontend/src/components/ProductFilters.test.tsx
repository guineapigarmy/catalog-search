import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'

import { EMPTY_FILTERS } from '@/lib/api'
import { categories, tags } from '@/test/fakeApi'

import { ProductFilters } from './ProductFilters'

function renderFilters(props: Partial<ComponentProps<typeof ProductFilters>> = {}) {
  const onChange = vi.fn()
  const onRetry = vi.fn()
  render(
    <ProductFilters
      filters={EMPTY_FILTERS}
      categories={categories}
      tags={tags}
      failed={{ categories: false, tags: false }}
      onRetry={onRetry}
      onChange={onChange}
      {...props}
    />,
  )
  return { onChange, onRetry }
}

// The button's name is the tag followed by its product count.
const tagButton = (tag: string) => screen.getByRole('button', { name: new RegExp(`^${tag}`) })

it('lists each category and tag with its product count', () => {
  renderFilters()

  expect(screen.getByRole('checkbox', { name: 'Wire & Cable' })).not.toBeChecked()
  expect(tagButton('outdoor')).toHaveAttribute('aria-pressed', 'false')
})

it('adds a ticked category to the ones already selected', async () => {
  const { onChange } = renderFilters({ filters: { ...EMPTY_FILTERS, categories: [1] } })

  await userEvent.click(screen.getByRole('checkbox', { name: 'Breakers & Panels' }))

  expect(onChange).toHaveBeenCalledWith({ categories: [1, 4] })
})

it('removes a category that was already ticked', async () => {
  const { onChange } = renderFilters({ filters: { ...EMPTY_FILTERS, categories: [1, 4] } })

  expect(screen.getByRole('checkbox', { name: 'Wire & Cable' })).toBeChecked()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Wire & Cable' }))

  expect(onChange).toHaveBeenCalledWith({ categories: [4] })
})

it('toggles a tag', async () => {
  const { onChange } = renderFilters({ filters: { ...EMPTY_FILTERS, tags: [6] } })

  expect(tagButton('outdoor')).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(tagButton('weatherproof'))
  await userEvent.click(tagButton('outdoor'))

  expect(onChange.mock.calls).toEqual([[{ tags: [6, 7] }], [{ tags: [] }]])
})

it('switches between matching any tag and all tags', async () => {
  const { onChange } = renderFilters()
  expect(screen.getByText('Products with at least one of the selected tags.')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('radio', { name: 'Match all' }))

  expect(onChange).toHaveBeenCalledWith({ tagsMatch: 'all' })
})

it('keeps the current mode when its button is clicked again', async () => {
  const { onChange } = renderFilters()

  await userEvent.click(screen.getByRole('radio', { name: 'Match any' }))

  expect(onChange).not.toHaveBeenCalled()
})

it('offers a retry for a list that failed to load', async () => {
  const { onRetry } = renderFilters({
    categories: undefined,
    failed: { categories: true, tags: false },
  })

  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(onRetry).toHaveBeenCalledOnce()
})
