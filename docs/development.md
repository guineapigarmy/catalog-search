# Development

[← README](../README.md)

- [Make targets](#make-targets)
- [Project structure](#project-structure)
- [Sample data](#sample-data)
- [Linting and formatting](#linting-and-formatting)
  - [Pre-commit hook](#pre-commit-hook)
- [Tests and checks](#tests-and-checks)
- [CI and Dependabot](#ci-and-dependabot)

## Make targets

Run `make` on its own for this list.

| Target | What it does |
| --- | --- |
| `up` / `down` / `stop` / `restart` | Start (and wait until healthy), remove, stop, recreate the stack |
| `logs`, `ps`, `urls` | Follow logs, show service health, print the local URLs |
| `seed` | Load the sample data fixture |
| `dump-data` | Export the catalog tables to the sample data fixture |
| `migrate`, `makemigrations` | Django migrations |
| `superuser` | Create another admin account (interactive) |
| `shell`, `dbshell` | Django shell, psql |
| `test` | Backend and frontend test suites |
| `lint` | Lint and check formatting: ruff (backend), oxlint and oxfmt (frontend) |
| `format` | Format everything: ruff (with its automatic fixes) and oxfmt |
| `hooks` | Install the git pre-commit hook that runs `make format` |
| `check` | Everything CI runs: Django system checks, migration drift, lint, tests, frontend type-check and build |
| `lock` | Re-lock Python dependencies with Poetry after editing `pyproject.toml` |
| `clean` | Stop the stack and delete the database volume |

## Project structure

```
Makefile, docker-compose.yml, .env.example
.github/             CI workflow, Dependabot config and its auto-merge workflow
.githooks/           the pre-commit hook (make hooks)
docs/                this documentation
backend/
  config/            settings (environment-driven), urls, wsgi/asgi
  apps/
    core/            project-wide pieces: the ensure_superuser command
    catalog/         models, querysets, filters, serializers, views, admin, tests
  pyproject.toml, poetry.lock, Dockerfile, entrypoint.sh
frontend/
  src/               App.tsx, components/, hooks/, lib/api.ts, each with its
                     *.test.ts(x); test/ holds the test setup and the fake API
  Dockerfile, vite.config.ts, components.json (shadcn)
```

Django apps go under `backend/apps/`. There's one so far. To add another:

```bash
mkdir backend/apps/orders
docker compose exec backend python manage.py startapp orders apps/orders
```

then set `name = "apps.orders"` and `label = "orders"` in its `apps.py`, add
`"apps.orders"` to `INSTALLED_APPS`, and include its `urls.py` in `config/urls.py`.

On every start the backend container runs migrations and `ensure_superuser`
([`entrypoint.sh`](../backend/entrypoint.sh)), which skips the account if it exists
or the variables aren't set.

## Sample data

The 6 categories, 12 tags and 23 products were entered one by one through the Django
admin forms, then exported with:

```bash
make dump-data   # python manage.py dumpdata catalog --indent 2 --output apps/catalog/fixtures/sample_data.json
```

`make seed` loads it back with `loaddata`. The fixture keeps its primary keys, so it's
meant for a fresh database (`make clean && make up && make seed`). Loaded over other
data, it overwrites any rows with the same ids.
[`test_fixture.py`](../backend/apps/catalog/tests/test_fixture.py) checks that it has at
least 5 categories, 10 tags and 20 products, that every row passes model validation,
and that every product has a description and at least one tag.

## Linting and formatting

The backend uses [ruff](https://docs.astral.sh/ruff/) for both. `ruff check` lints,
with the flake8, isort, pyupgrade, bugbear and flake8-django rules picked in
`backend/pyproject.toml`. `ruff format` formats; its output is close to Black's, so
there's no Black.

The frontend lints with [oxlint](https://oxc.rs/docs/guide/usage/linter), which
replaces ESLint and has the recommended rules built in, and formats with
[oxfmt](https://oxc.rs/docs/guide/usage/formatter) from the same project. oxfmt
matches Prettier's output. Its settings in `frontend/.oxfmtrc.json`:

- no semicolons, single quotes, 100-character lines
- Tailwind classes sorted the way Prettier's Tailwind plugin does, using the theme in
  `src/index.css`
- imports sorted in blocks: Node built-ins, packages, `@/…` modules, then relative
  paths
- `package.json` keys in the usual order and `scripts` alphabetical, which here
  matches Prettier's package.json plugin
- `src/components/ui/` left alone, since those files are shadcn's generated code

Type checking is `tsc -b`, which runs as part of `npm run build`.

`make format` formats both halves. `make lint` and CI fail on anything unformatted or
any lint error.

### Pre-commit hook

Run `make hooks` once per clone. It points git at [`.githooks/`](../.githooks/pre-commit),
and from then on any commit touching `backend/` or `frontend/` runs `make format`
first and includes the fixes.

- If the formatter changes a file you only partly staged (`git add -p`), the commit
  stops, because adding the fix would add your unstaged changes too. Stage the file
  yourself and commit again.
- If ruff reports a problem it can't fix, the commit stops; `make lint` shows it.
- If the stack isn't running, the hook prints a warning and lets the commit through;
  CI still checks formatting.

Skip it for one commit with `git commit --no-verify`.

## Tests and checks

```bash
make test    # backend (Django test runner, against Postgres), then frontend (Vitest)
make check   # system checks, migration drift, ruff, oxlint, oxfmt, tests, frontend build
```

The backend tests cover model constraints and `PROTECT`; each queryset method alone and in
combination (any vs all, duplicate ids, no duplicate rows); the API's response
shape, combined filters, invalid input, ordering, pagination and query counts; the
admin (changelist query counts, creating a product with tags, duplicate-name
errors); and the sample fixture.

The frontend tests run in jsdom with Vitest and Testing Library. Each sits beside
the file it covers. They cover the query-string helpers; the filter state (page
reset, history); the states of each component (loading, empty, rejected filter,
missing page); and the whole page against a fake API in
[`App.test.tsx`](../frontend/src/App.test.tsx).

## CI and Dependabot

[`ci.yml`](../.github/workflows/ci.yml) runs what `make check` runs, on every pull
request and every push to `main`. The `backend` job tests against a Postgres
service; the `frontend` job lints, tests and builds.

[Dependabot](../.github/dependabot.yml) watches the Python and npm packages, the
Docker base images, the Postgres image and the GitHub Actions, and only opens pull
requests for security fixes. [`dependabot-auto-merge.yml`](../.github/workflows/dependabot-auto-merge.yml)
turns on auto-merge for each one, so GitHub squash-merges it after both CI jobs pass.
If an update breaks a check, it stays open until someone looks.

The repository settings this needs:

- Dependabot alerts and Dependabot security updates are on.
- Auto-merge is allowed, and squash is the only merge method.
- `main` is protected: the `backend` and `frontend` checks must pass before a pull
  request can merge, and force pushes and deleting the branch are blocked.
