import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { useDebounce } from './useDebounce'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

it('returns the first value at once', () => {
  const { result } = renderHook(() => useDebounce('copper', 300))
  expect(result.current).toBe('copper')
})

it('waits until the value has stopped changing', () => {
  const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
    initialProps: { value: 'c' },
  })

  rerender({ value: 'co' })
  wait(299)
  rerender({ value: 'cop' })
  wait(299)
  expect(result.current).toBe('c')

  wait(1)
  expect(result.current).toBe('cop')
})
