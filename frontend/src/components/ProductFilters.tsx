import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Facet, ProductFilters as Filters, TagMatch } from '@/lib/api'

type Props = {
  filters: Filters
  categories: Facet[] | undefined
  tags: Facet[] | undefined
  /** Lists that failed to load. They show an error with a retry link, not a skeleton. */
  failed: { categories: boolean; tags: boolean }
  onRetry: () => void
  onChange: (changes: Partial<Omit<Filters, 'page'>>) => void
}

function toggle(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id]
}

function FacetSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-5 w-3/4" />
      ))}
    </div>
  )
}

function FacetError({ onRetry }: { onRetry: () => void }) {
  return (
    <p className="text-sm text-destructive">
      Couldn't load this list.{' '}
      <Button variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
        Try again
      </Button>
    </p>
  )
}

export function ProductFilters({ filters, categories, tags, failed, onRetry, onChange }: Props) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-medium">Category</h2>
        {categories ? (
          <ul className="space-y-2">
            {categories.map((category) => {
              const id = `category-${category.id}`
              return (
                <li key={category.id} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={filters.categories.includes(category.id)}
                    onCheckedChange={() =>
                      onChange({ categories: toggle(filters.categories, category.id) })
                    }
                  />
                  <Label htmlFor={id} className="flex-1 font-normal">
                    {category.name}
                  </Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {category.product_count}
                  </span>
                </li>
              )
            })}
          </ul>
        ) : failed.categories ? (
          <FacetError onRetry={onRetry} />
        ) : (
          <FacetSkeleton />
        )}
        <p className="text-xs text-muted-foreground">
          Several categories show products in any of them.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Tags</h2>
        {tags ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const selected = filters.tags.includes(tag.id)
              return (
                <Badge key={tag.id} asChild variant={selected ? 'default' : 'outline'}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ tags: toggle(filters.tags, tag.id) })}
                    className="cursor-pointer"
                  >
                    {tag.name}
                    <span className="tabular-nums opacity-60">{tag.product_count}</span>
                  </button>
                </Badge>
              )
            })}
          </div>
        ) : failed.tags ? (
          <FacetError onRetry={onRetry} />
        ) : (
          <FacetSkeleton />
        )}

        <div className="space-y-1.5 pt-1">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            value={filters.tagsMatch}
            onValueChange={(value) => value && onChange({ tagsMatch: value as TagMatch })}
            aria-label="How several tags combine"
          >
            <ToggleGroupItem value="any">Match any</ToggleGroupItem>
            <ToggleGroupItem value="all">Match all</ToggleGroupItem>
          </ToggleGroup>
          <p className="text-xs text-muted-foreground">
            {filters.tagsMatch === 'any'
              ? 'Products with at least one of the selected tags.'
              : 'Only products that have every selected tag.'}
          </p>
        </div>
      </section>
    </div>
  )
}
