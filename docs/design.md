# Design

[← README](../README.md)

- [Data model](#data-model)
- [Admin](#admin)
- [Frontend behaviour](#frontend-behaviour)
- [With more time](#with-more-time)

The assumptions behind these choices are listed in the
[README](../README.md#assumptions).

## Data model

```
Category 1 ──── * Product * ──── * Tag
```

The models are in [`models.py`](../backend/apps/catalog/models.py).

- A product's category is a `ForeignKey` with `on_delete=PROTECT`. You can't delete a
  category that still has products; `CASCADE` would take the products with it and
  `SET_NULL` would leave them without one.
- Tags are an optional `ManyToManyField`.
- Category and tag names are unique ignoring case (`UniqueConstraint(Lower("name"))`),
  so "Copper" and "copper" can't both exist. The admin shows this as a form error.
- SKU is unique. Price is a `DecimalField`, since floats and money don't mix, and both
  a validator and a database `CheckConstraint` keep it from going negative.
- `created_at` and `updated_at` come from an abstract base model.
- Products order by `name`, then `pk`, so two products with the same name can't swap
  places between pages.
- The description search has a trigram index behind it; see
  [docs/queries.md](queries.md#search).

## Admin

All the data goes in through the admin ([`admin.py`](../backend/apps/catalog/admin.py)),
so it got some attention too. The category and tag lists have a sortable product
count, and no changelist runs a query per row: the category is joined, tags are
prefetched and counts are annotated. Products can be filtered by category and tag
and searched by name, SKU and description. The product form picks its category and tags
through type-ahead search boxes, which still work with hundreds of tags.

## Frontend behaviour

- Filters are kept in the URL with the API's parameter names. It uses
  `history.replaceState`, so typing doesn't fill the back button's history.
- The search waits for a 300 ms pause in typing. While new results load, the old
  ones stay on screen, faded.
- A URL value that can't be an id (`?category=abc`) is dropped on load. One that
  could be but doesn't exist, like a tag deleted since the link was shared, goes to
  the API, and the page shows the 400's field error with a "Clear filters" button.
- First load, an empty catalog (with a link to the admin), no matches, a page past
  the end and a server error each get their own message.
- If the category or tag list fails to load, it says so and offers "Try again".
- Vite's dev server proxies `/api` to the backend, so there's no CORS setup.

## With more time

- Better search: Postgres full-text search (`SearchVector` with a GIN index) for
  stemming and ranking, or trigram similarity so typos still match.
- For a big catalog, cursor pagination in place of `COUNT(*)` plus offset, and
  category and tag counts that follow the current filters.
- A Playwright test of the main flow in a real browser, and a type-ahead tag picker
  on the search page once there are too many tags to list.
- A production build: multi-stage image serving the compiled frontend, gunicorn,
  HTTPS and static file settings.
