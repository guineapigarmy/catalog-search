import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PAGE_SIZE } from '@/lib/api'

type Props = {
  page: number
  count: number
  onPageChange: (page: number) => void
}

export function Pagination({ page, count, onPageChange }: Props) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  if (pages === 1) return null

  return (
    <nav className="flex items-center justify-center gap-3" aria-label="Pagination">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeftIcon data-icon="inline-start" />
        Previous
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">
        Page {page} of {pages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= pages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
        <ChevronRightIcon data-icon="inline-end" />
      </Button>
    </nav>
  )
}
