#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required." >&2
  exit 1
fi

stamp="$(date +%Y%m%d-%H%M%S)"
out="${1:-tectrionix_hrms-${stamp}.dump}"

pg_dump --format=custom --file="$out" "$DATABASE_URL"
echo "Wrote $out"
