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
export SKILL_TEST_PROJECT="$stage/project"
mkdir -p "$SKILL_TEST_PROJECT/.agents/skills" "$SKILL_TEST_PROJECT/.git"
cp -R "$root/skills/dsh-plugin-adaptation" "$SKILL_TEST_PROJECT/.agents/skills/"

log="$stage/web.log"
"$DSH_BIN" --profile web --patch "$root/tests/ci-fixture/skill-probe.patch.yml" \
  --host 127.0.0.1 --port 0 --no-open > "$log" 2>&1 &
host_pid=$!
for ((attempt = 0; attempt < 120; attempt++)); do
  if grep -Fq 'Standalone project Skill verified' "$log" && grep -Fq 'dsh web: http://' "$log"; then
    printf 'DSH %s loaded the standalone project Skill and started Web.\n' "$DSH_VERSION"
    exit 0
  fi
  if ! kill -0 "$host_pid" 2>/dev/null; then break; fi
  sleep 0.25
done
sed -E 's|https?://[^[:space:]]+|[local URL]|g' "$log" >&2
exit 1
