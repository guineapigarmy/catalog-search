import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { SearchBox } from './SearchBox'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const type = (text: string) =>
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } })

it('starts with the text from the address', () => {
  render(<SearchBox initialValue="copper" onSearch={vi.fn()} />)
  expect(screen.getByRole('searchbox')).toHaveValue('copper')
})

it('reports only the text the user stopped on', () => {
  const onSearch = vi.fn()
  render(<SearchBox initialValue="" onSearch={onSearch} />)
  onSearch.mockClear()

  type('c')
  type('co')
  type('copper')
  expect(onSearch).not.toHaveBeenCalled()

  act(() => {
    vi.advanceTimersByTime(300)
  })
  expect(onSearch.mock.calls).toEqual([['copper']])
})
