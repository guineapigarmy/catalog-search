#!/bin/sh
# Runs on every start, then execs the container command (runserver by default).
set -e

python manage.py migrate --noinput
python manage.py ensure_superuser

exec "$@"
