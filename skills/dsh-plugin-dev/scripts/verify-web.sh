#!/usr/bin/env bash
# Verify trusted DSH bundle tarballs in a disposable Web profile.
set -euo pipefail

fail() {
  printf 'FAIL: %s\n' "$*" >&2
  if [[ -n "${stage:-}" && "${DSH_KEEP_FAILED:-0}" != 1 ]]; then
    echo 'Set DSH_KEEP_FAILED=1 to retain private logs when reproducing.' >&2
  fi
  exit 1
}
[[ $# -gt 0 ]] || fail 'Usage: DSH_BIN=/path/to/dsh bash verify-web.sh bundle.tgz [other.tgz ...]'
bin="$(command -v "${DSH_BIN:-dsh}")" || fail 'Set DSH_BIN to the target executable'
absolute_path() {
  local dir
  dir="$(cd -- "$(dirname -- "$1")" && pwd -P)" || return 1
  printf '%s/%s\n' "$dir" "$(basename -- "$1")"
}
bin="$(absolute_path "$bin")"
patch="${DSH_PROBE_PATCH:-}"
marker="${DSH_PROBE_SUCCESS:-}"
extra=()
if [[ -n "$patch" || -n "$marker" ]]; then
  [[ -f "$patch" && -n "$marker" && "$marker" != *$'\n'* ]] || fail 'Supply both a probe patch and a single success line'
  extra=(--patch "$(absolute_path "$patch")")
fi

umask 077
stage="$(mktemp -d "${TMPDIR:-/tmp}/dsh-verify.XXXXXXXX")"
stage="$(cd "$stage" && pwd -P)"
pid=''
cleanup() {
  local status=$?
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  if [[ "$status" != 0 && "${DSH_KEEP_FAILED:-0}" == 1 ]]; then
    printf 'Private diagnostics retained at %q. Inspect locally and remove after use.\n' "$stage" >&2
  else
    rm -rf -- "$stage"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
export DSH_HOME="$stage/home" DSH_TELEMETRY_DISABLED=1
mkdir "$DSH_HOME" "$stage/project"
archives=()
names=()
versions=()
for file in "$@"; do
  [[ -f "$file" ]] || fail "No file: $file"
  file="$(absolute_path "$file")"
  archives+=("$file")
  identity="$(tar -xOf "$file" package/package.json | node -e '
    const fs = require("node:fs")
    const pkg = JSON.parse(fs.readFileSync(0, "utf8"))
    const patch = pkg.dsh?.bundle?.patch
    const paths = Array.isArray(patch) ? patch : [patch]
    const meta = [pkg.name, pkg.version, pkg.engines?.dsh ?? "(check peers)"]
    if (meta.some(x => typeof x !== "string" || !x || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(x)) ||
        !/^(?:@[\w-][\w.-]*\/)?[\w-][\w.-]*$/.test(pkg.name) ||
        !paths.length || !paths.every(x => typeof x === "string" && x.length)) {
      throw Error("Expected a named, versioned DSH bundle with a patch")
    }
    console.error("Archive", pkg.name, pkg.version, "DSH", pkg.engines?.dsh ?? "(check peers)")
    console.log(pkg.name + "\t" + pkg.version)
  ')" || fail 'Invalid archive or manifest'
  IFS=$'\t' read -r name version <<< "$identity"
  names+=("$name")
  versions+=("$version")
done

cd "$stage/project"
version="$("$bin" --version)"
printf 'DSH %s, isolated web profile\n' "$version"
[[ -z "${DSH_EXPECT_VERSION:-}" || "$version" == "$DSH_EXPECT_VERSION" ]] || fail 'Unexpected DSH version'
install_args=(--ignore-scripts)
if [[ "${DSH_INSTALL_SCRIPTS:-0}" == 1 ]]; then
  install_args=()
  echo 'Install lifecycle scripts permitted by caller. Host policy still applies.'
else
  echo 'Install lifecycle scripts disabled. Results apply to this installation mode.'
fi
"$bin" plugin --profile web add "${archives[@]}" ${install_args[@]+"${install_args[@]}"} > "$stage/install.log" 2>&1 ||
  fail 'Install failed. Inspect package compatibility, pnpm and registry access.'
"$bin" --profile web --dump-config > "$stage/config" 2> "$stage/config.log" ||
  fail 'Could not compose profile'
for i in "${!names[@]}"; do
  name="${names[$i]}"
  node -e '
    const [name, version] = process.argv.slice(1)
    const manifest = require("node:path").join(process.env.DSH_HOME, "profiles", "web", "node_modules", name, "package.json")
    try {
      const pkg = JSON.parse(require("node:fs").readFileSync(manifest, "utf8"))
      if (pkg.name !== name || pkg.version !== version) process.exit(1)
    } catch { process.exit(1) }
  ' -- "$name" "${versions[$i]}" || fail "Installed manifest mismatch: expected $name@${versions[$i]} in Web profile"
  grep -Fxq -- "# == $name" "$stage/config" || fail "Missing bundle layer: $name"
  printf 'Configured %s\n' "$name"
done

if [[ -n "$marker" ]]; then
  export DSH_PROBE_RESULT="$stage/probe-result"
fi
# Explicit expansion works on macOS Bash 3.2 with nounset and no patch.
"$bin" --profile web ${extra[@]+"${extra[@]}"} --host 127.0.0.1 --port 0 --no-open > "$stage/web.log" 2>&1 &
pid=$!
for ((i=0; i<180; i++)); do
  kill -0 "$pid" 2>/dev/null || fail 'Web host exited during startup'
  if grep -Fq 'dsh web: http://' "$stage/web.log"; then
    if [[ -z "$marker" ]]; then
      echo 'PASS: installation, bundle layer and Web startup only. Feature checks still required.'
      exit 0
    fi
    if [[ -f "$DSH_PROBE_RESULT" ]] && printf '%s\n' "$marker" | cmp -s - "$DSH_PROBE_RESULT"; then
      echo 'PASS: installation, bundle layer, Web startup and supplied probe.'
      exit 0
    fi
  fi
  sleep 0.25
done
fail 'Timed out waiting for Web startup or the supplied probe. Reproduce in an isolated profile to inspect local logs.'
