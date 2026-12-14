# Product catalog

Product catalog for an electrical and construction supply business. Each product
belongs to one category and has any number of tags. A single page searches product
descriptions and filters by category and tag, in any combination.

Backend: Django 6.1, Django REST Framework, django-filter, PostgreSQL 18.
Frontend: React 19, TypeScript, Vite, Tailwind, shadcn/ui. Docker Compose runs the
services and a Makefile wraps the common commands.

## Contents

- [Quick start](#quick-start)
  - [Ports](#ports)
  - [Building the frontend](#building-the-frontend)
- [Search](#search)
- [Assumptions](#assumptions)
- [Where to look](#where-to-look)
- [More documentation](#more-documentation)
- [AI attribution](#ai-attribution)

## Quick start

Requires Docker (Compose v2). Make is optional.

```bash
make up      # build and start the stack; creates .env on first run
make seed    # load the sample data: 6 categories, 12 tags, 23 products
```

Without Make, the equivalent commands are:

```bash
cp .env.example .env
docker compose up --detach --build --wait
docker compose exec backend python manage.py loaddata sample_data
```

| Service | URL |
| --- | --- |
| Search page | http://localhost:5173 |
| API | http://localhost:8000/api/ |
| Admin | http://localhost:8000/admin/ |

The admin login is the `DJANGO_SUPERUSER_*` pair in `.env`, copied from
[`.env.example`](.env.example). It is for local development only.

`make down` stops the stack and keeps the data; `make clean` also deletes the
database. `make` lists all targets, and `make hooks` installs a pre-commit hook that
formats staged code. See [docs/development.md](docs/development.md).

The sample data was entered through the Django admin and exported to a fixture
([details](docs/development.md#sample-data)).

### Ports

If 8000 or 5173 is in use, set `BACKEND_PORT` or `FRONTEND_PORT` in `.env` and run
`make up` again. Postgres is not published to the host.

### Building the frontend

`make up` installs the dependencies and runs the Vite dev server, so development
needs no separate build. For a production build:

```bash
docker compose exec frontend npm run build   # type-check, then write frontend/dist/
```

Without Docker, using Node 26 with the backend on localhost:8000:

```bash
cd frontend
npm ci
npm run dev     # http://localhost:5173, proxies /api to the backend
npm test        # Vitest
npm run build   # type-check, then write frontend/dist/
```

## Search

- Search matches descriptions only. Every word must appear, in any order or case.
  Name and SKU are searchable in the admin.
- Several categories match any of them. A product has one category, so requiring
  all would always return nothing.
- Several tags match any of them by default; Match all requires every one.
- Search, categories and tags combine with AND.
- Filters are kept in the URL, so a filtered view can be bookmarked or shared.

Example with the sample data:

| Filters | Results |
| --- | --- |
| Search `copper` | 5 |
| + category Breakers & Panels | 2 |
| + tags outdoor, weatherproof | 1: *200 A Outdoor Load Center, 40 Spaces* |

```
GET /api/products/?search=copper&category=4&tags=6&tags=7
```

Tags outdoor and weatherproof alone return 10 products with Match any and 7 with
Match all.

## Assumptions

- The API is public and read-only. Data is managed in the admin, which requires a
  staff login.
- Prices are shown in US dollars; the model stores a decimal with no currency.
- PostgreSQL, not SQLite, to match production and to support the trigram index used
  by the description search.
- Docker is required. It gives every machine the same environment, needs no local
  Python, Node or Postgres install, and pins the versions production would run.
- The Docker setup is for development. Production would serve the built frontend as
  static files and run gunicorn behind a proxy.

## Where to look

| What | File |
| --- | --- |
| Models | [`backend/apps/catalog/models.py`](backend/apps/catalog/models.py) |
| Search and filter queries | [`backend/apps/catalog/querysets.py`](backend/apps/catalog/querysets.py) |
| Parameter validation | [`backend/apps/catalog/filters.py`](backend/apps/catalog/filters.py) |
| API views | [`backend/apps/catalog/views.py`](backend/apps/catalog/views.py) |
| Admin | [`backend/apps/catalog/admin.py`](backend/apps/catalog/admin.py) |
| Trigram index | [`backend/apps/catalog/migrations/0002_description_trigram_index.py`](backend/apps/catalog/migrations/0002_description_trigram_index.py) |
| Sample data | [`backend/apps/catalog/fixtures/sample_data.json`](backend/apps/catalog/fixtures/sample_data.json) |
| Backend tests | [`backend/apps/catalog/tests/`](backend/apps/catalog/tests/) |
| Search page | [`frontend/src/App.tsx`](frontend/src/App.tsx), [`frontend/src/components/`](frontend/src/components/) |
| API client and URL state | [`frontend/src/lib/api.ts`](frontend/src/lib/api.ts), [`frontend/src/hooks/useProductFilters.ts`](frontend/src/hooks/useProductFilters.ts) |
| Frontend tests | [`frontend/src/App.test.tsx`](frontend/src/App.test.tsx) and a `*.test.ts(x)` file beside each module |

## More documentation

| Document | Covers |
| --- | --- |
| [docs/queries.md](docs/queries.md) | API endpoints and parameters, the search and filter queries and their SQL |
| [docs/design.md](docs/design.md) | Data model, admin, frontend behaviour, future work |
| [docs/development.md](docs/development.md) | Make targets, layout, sample data, linting, tests, CI, Dependabot |

## AI attribution

Claude Code was used for:

1. Bootstrapping the frontend and backend from my existing starter kit for Django
   apps and React frontends: the `apps/` layout, Poetry, Docker Compose services,
   the Makefile, linting and formatting (ruff, oxlint, oxfmt) and the pre-commit
   hook. Also the repository configuration: the GitHub Actions CI workflow,
   Dependabot security updates with auto-merge, and branch protection on `main`. I
   reviewed the output and adjusted it manually where necessary.
2. Writing the documentation: the README apart from this section, the guides in
   `docs/` and the code comments. I reviewed the output and adjusted it manually
   where necessary.
3. Validating the implementation against the requirements: checking each item in
   the brief, checking for and flagging edge cases such as malformed, blank or
   repeated filter parameters, running the test suite and `make check`, and testing
   a fresh clone on an empty database, including the search example above and the
   admin login.
