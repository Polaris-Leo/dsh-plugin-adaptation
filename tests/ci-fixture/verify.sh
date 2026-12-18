#!/usr/bin/env bash
set -euo pipefail

: "${DSH_BIN:?Expected the reusable workflow to supply DSH_BIN}"
: "${DSH_HOME:?Expected the reusable workflow to supply an isolated DSH_HOME}"
: "${DSH_VERSION:?Expected the reusable workflow to supply DSH_VERSION}"

root="$(cd -- "$(dirname -- "$0")/../.." && pwd -P)"
stage="$(mktemp -d)"
cleanup() {
  if [[ -n "${host_pid:-}" ]]; then
    kill "$host_pid" 2>/dev/null || true
    wait "$host_pid" || true
  fi
  rm -rf -- "$stage"
}
trap cleanup EXIT
export DSH_TELEMETRY_DISABLED=1
test "$("$DSH_BIN" --version)" = "$DSH_VERSION"
"$root/scripts/package.sh" "$stage"
archives=("$stage"/*.tgz)
"$DSH_BIN" plugin --profile web add "${archives[0]}"
"$DSH_BIN" --profile web --dump-config > "$stage/profile.yml"
grep -Fx '# == @nakiripolaris/dsh-plugin-adaptation' "$stage/profile.yml"
grep -Fx -- '- id: dsh-plugin-adaptation' "$stage/profile.yml"

log="$stage/web.log"
"$DSH_BIN" --profile web --patch "$root/tests/ci-fixture/skill-probe.patch.yml" \
  --host 127.0.0.1 --port 0 --no-open > "$log" 2>&1 &
host_pid=$!
for ((attempt = 0; attempt < 120; attempt++)); do
  if grep -Fq 'DSH adaptation skill and workflow loaded' "$log" && grep -Fq 'dsh web: http://' "$log"; then
    printf 'DSH %s loaded the bundled Skill and started Web.\n' "$DSH_VERSION"
    exit 0
  fi
  if ! kill -0 "$host_pid" 2>/dev/null; then break; fi
  sleep 0.25
done
sed -E 's/(token=)[A-Za-z0-9_-]+/\1[redacted]/g' "$log" >&2
exit 1
