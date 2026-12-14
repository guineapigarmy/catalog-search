# API and queries

[← README](../README.md)

The API is read-only (`GET`); data is managed through the admin. With the stack
running, http://localhost:8000/api/ is browsable.

- [Endpoints](#endpoints)
- [Query parameters](#query-parameters)
- [How the filters are built](#how-the-filters-are-built)
  - [Search](#search)
  - [Categories](#categories)
  - [Tags: any vs all](#tags-any-vs-all)
- [Invalid input](#invalid-input)
- [Query count per page](#query-count-per-page)

## Endpoints

| Endpoint | Returns |
| --- | --- |
| `GET /api/products/` | Paginated products (12 per page) with nested category and tags |
| `GET /api/products/{id}/` | One product |
| `GET /api/categories/` | All categories with `product_count` |
| `GET /api/tags/` | All tags with `product_count` |

## Query parameters

For `/api/products/`:

| Parameter | Example | Behaviour |
| --- | --- | --- |
| `search` | `search=copper bus` | Every whitespace-separated word must appear in the description, case-insensitive. Up to 10 words are used; at most 200 characters. |
| `category` | `category=1&category=4` | Category id, repeatable. Matches any of them. |
| `tags` | `tags=6&tags=7` | Tag id, repeatable. |
| `tags_match` | `tags_match=all` | `any` (default) or `all`, for several tags. |
| `ordering` | `ordering=-price` | `name` (default), `price` or `created_at`, `-` for descending. |
| `page` | `page=2` | Page number. |

The parameters combine. For example, products in category 4 whose description
contains "copper", tagged both 6 and 7:

```
GET /api/products/?search=copper&category=4&tags=6&tags=7&tags_match=all
```

## How the filters are built

The queries live on a custom `ProductQuerySet`
([`querysets.py`](../backend/apps/catalog/querysets.py)) with one chainable method per
filter. Each returns the queryset unchanged when its input is empty, so the filter
class just chains all three:

```python
queryset.search(text).in_categories(category_ids).with_tags(tag_ids, match=match)
```

The django-filter `ProductFilter` ([`filters.py`](../backend/apps/catalog/filters.py))
only declares and validates the parameters. With the queries on the queryset, the
shell or another view can use them, and the tests don't need HTTP.

### Search

Each word becomes `Q(description__icontains=word)`, ANDed together. On Postgres that
compiles to `UPPER("description"::text) LIKE UPPER('%word%')`.

A B-tree index is no use for `LIKE '%…%'`. Migration 0002 enables `pg_trgm` and adds
a GIN trigram index on `UPPER(description)`, the same expression Django generates, so
the search can use the index once the table is big enough to need it. With 23 rows
Postgres picks a sequential scan, as it should. Turn `enable_seqscan` off and
`EXPLAIN` shows a bitmap index scan on `catalog_product_desc_trgm`.

### Categories

`category_id IN (...)` on the foreign key column. No join.

### Tags: any vs all

The obvious version, `Product.objects.filter(tags__in=ids)`, joins the tag table and
returns a product once per matching tag. Pick two tags and it shows up twice, which
then needs `.distinct()`, and that gets awkward with ordering and pagination counts.
Both versions here use a subquery on the link table, so each product comes back once.

Any is a correlated `EXISTS`:

```sql
WHERE EXISTS (
  SELECT 1 FROM catalog_product_tags U0
  WHERE U0.tag_id IN (6, 7) AND U0.product_id = catalog_product.id
)
```

All keeps products whose link rows cover every selected tag:

```sql
WHERE catalog_product.id IN (
  SELECT U0.product_id FROM catalog_product_tags U0
  WHERE U0.tag_id IN (6, 7)
  GROUP BY 1 HAVING COUNT(U0.tag_id) = 2
)
```

Tag ids are de-duplicated first; otherwise `tags=6&tags=6` would ask for a count of 2
that no product can reach. The count is exact because each (product, tag) pair is
unique in the link table.

## Invalid input

- An unknown or non-numeric id (`category=abc`, `tags=999`) or an unsupported
  `tags_match` returns **400** with the field error, for example
  `{"category": ["“abc” is not a valid value."]}`. Dropping the parameter instead
  would return more than was asked for.
- A blank value (`category=`) is treated as not given.
- A repeated tag id (`tags=6&tags=6&tags=7`) counts once.
- A page past the end returns **404** (`{"detail": "Invalid page."}`).
- An unknown `ordering` field is ignored (DRF's default behaviour).

## Query count per page

The list joins the category into the main query (`select_related`) and loads the
page's tags in one more (`prefetch_related`). An unfiltered page is 3 queries: count,
page, tags. Filtering by category and tag adds 2, because django-filter checks that
the ids exist. The tests check that these numbers don't grow with more products. The
category and tag endpoints get `product_count` from one `COUNT ... GROUP BY` query.
