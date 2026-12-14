# Run `make` to list the targets. Everything runs in Docker Compose, so the host
# only needs Docker and Make.

COMPOSE := docker compose
MANAGE  := $(COMPOSE) exec backend python manage.py
FIXTURE := apps/catalog/fixtures/sample_data.json

.DEFAULT_GOAL := help
.PHONY: help up down stop restart build logs ps urls migrate makemigrations superuser \
        seed dump-data shell dbshell test lint format hooks check lock clean

help: ## List the available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

.env:
	cp .env.example .env

up: .env ## Build and start the stack, wait until it is healthy
	$(COMPOSE) up --detach --build --renew-anon-volumes --wait
	@$(MAKE) --no-print-directory urls

down: ## Stop and remove the containers (the database volume is kept)
	$(COMPOSE) down

stop: ## Stop the containers without removing them
	$(COMPOSE) stop

restart: down up ## Recreate the stack

build: .env ## Rebuild the images
	$(COMPOSE) build

logs: ## Follow the logs of every service
	$(COMPOSE) logs --follow --tail=100

ps: ## Show the services and their health
	$(COMPOSE) ps

# Reads one value from .env as text. Sourcing the file would choke on, or run,
# characters a secret key can contain (& ( ) $). Handles the forms Compose
# accepts: leading spaces, "export ", quotes, a trailing # comment, CRLF.
env_value = $(shell sed -n -E 's/^[[:space:]]*(export[[:space:]]+)?$(1)=//p' .env 2>/dev/null | tail -n 1 \
	| sed 's/[[:space:]]\#.*//' | tr -d "\"' \r")
# As in Compose, a port set in the shell wins over .env.
FRONTEND_URL = http://localhost:$(or $(FRONTEND_PORT),$(call env_value,FRONTEND_PORT),5173)
BACKEND_URL  = http://localhost:$(or $(BACKEND_PORT),$(call env_value,BACKEND_PORT),8000)

urls: .env ## Print the local URLs
	@echo ""
	@echo "  App:    $(FRONTEND_URL)"
	@echo "  API:    $(BACKEND_URL)/api/"
	@echo "  Admin:  $(BACKEND_URL)/admin/  (login: DJANGO_SUPERUSER_* in .env)"
	@echo ""

migrate: ## Apply database migrations
	$(MANAGE) migrate

makemigrations: ## Create migrations after changing models
	$(MANAGE) makemigrations

superuser: ## Create another admin account (interactive)
	$(MANAGE) createsuperuser

seed: ## Load the sample categories, tags and products
	$(MANAGE) loaddata sample_data

dump-data: ## Export the catalog data entered in the admin to the sample fixture
	$(MANAGE) dumpdata catalog --indent 2 --output $(FIXTURE)
	@echo "Wrote backend/$(FIXTURE)"

shell: ## Open a Django shell
	$(MANAGE) shell

dbshell: ## Open a psql shell on the database
	$(MANAGE) dbshell

test: ## Run the backend and frontend test suites
	$(MANAGE) test
	$(COMPOSE) exec frontend npm test

lint: ## Lint and check formatting: ruff (backend), oxlint and oxfmt (frontend)
	$(COMPOSE) exec backend ruff check .
	$(COMPOSE) exec backend ruff format --check .
	$(COMPOSE) exec frontend npm run lint
	$(COMPOSE) exec frontend npm run format:check

format: ## Format the code: ruff (backend) and oxfmt (frontend)
	$(COMPOSE) exec backend ruff format .
	$(COMPOSE) exec backend ruff check --fix .
	$(COMPOSE) exec frontend npm run format

hooks: ## Install the git pre-commit hook that runs `make format`
	git config core.hooksPath .githooks
	@echo "Installed: each commit now runs 'make format' (skip once with git commit --no-verify)."

check: ## Everything CI runs: Django checks, migration drift, lint, tests, frontend build
	$(MANAGE) check
	$(MANAGE) makemigrations --check --dry-run
	@$(MAKE) --no-print-directory lint
	@$(MAKE) --no-print-directory test
	$(COMPOSE) exec frontend npm run build

lock: ## Update backend/poetry.lock after editing backend/pyproject.toml
	$(COMPOSE) run --rm --no-deps --entrypoint poetry backend lock

clean: ## Stop the stack and delete the database volume (all data)
	$(COMPOSE) down --volumes --remove-orphans
