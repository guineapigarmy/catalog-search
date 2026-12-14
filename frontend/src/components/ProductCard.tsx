import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { Product } from '@/lib/api'

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

type Props = {
  product: Product
  selectedTagIds: number[]
}

export function ProductCard({ product, selectedTagIds }: Props) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{product.name}</CardTitle>
        <CardDescription>
          {product.category.name} · <span className="font-mono text-xs">{product.sku}</span>
        </CardDescription>
        <CardAction className="font-medium tabular-nums">
          {price.format(Number(product.price))}
        </CardAction>
      </CardHeader>
      <CardContent className="flex-1 text-sm text-muted-foreground">
        {product.description}
      </CardContent>
      {product.tags.length > 0 && (
        <CardFooter className="flex flex-wrap gap-1">
          {product.tags.map((tag) => (
            <Badge
              key={tag.id}
              // Highlight the tags the list is filtered by.
              variant={selectedTagIds.includes(tag.id) ? 'default' : 'secondary'}
            >
              {tag.name}
            </Badge>
          ))}
        </CardFooter>
      )}
    </Card>
  )
}
