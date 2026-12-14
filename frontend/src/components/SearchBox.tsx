import { SearchIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Input } from '@/components/ui/input'
import { useDebounce } from '@/hooks/useDebounce'

type Props = {
  initialValue: string
  onSearch: (text: string) => void
}

export function SearchBox({ initialValue, onSearch }: Props) {
  const [text, setText] = useState(initialValue)
  const debounced = useDebounce(text, 300)

  useEffect(() => {
    onSearch(debounced)
  }, [debounced, onSearch])

  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search descriptions, e.g. copper outdoor"
        aria-label="Search product descriptions"
        maxLength={200}
        className="pl-8"
      />
    </div>
  )
}
