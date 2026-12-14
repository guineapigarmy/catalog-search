import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom does no layout, so it has neither of these. Radix's checkbox observes
// its size and the pager scrolls to the top.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.scrollTo = () => {}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})
