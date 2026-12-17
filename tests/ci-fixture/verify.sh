#!/usr/bin/env bash
set -euo pipefail

: "${DSH_BIN:?Expected the reusable workflow to supply DSH_BIN}"
: "${DSH_HOME:?Expected the reusable workflow to supply an isolated DSH_HOME}"
: "${DSH_VERSION:?Expected the reusable workflow to supply DSH_VERSION}"

root="$(cd -- "$(dirname -- "$0")/../.." && pwd -P)"
stage="$(mktemp -d)"
trap 'rm -rf -- "$stage"' EXIT
test "$("$DSH_BIN" --version)" = "$DSH_VERSION"
"$root/scripts/package.sh" "$stage"
archives=("$stage"/*.tgz)
"$DSH_BIN" plugin --profile web add "${archives[0]}"
"$DSH_BIN" --profile web --dump-config > "$stage/profile.yml"
grep -Fx '# == @nakiripolaris/dsh-plugin-adaptation' "$stage/profile.yml"
grep -Fx -- '- id: dsh-plugin-adaptation' "$stage/profile.yml"
