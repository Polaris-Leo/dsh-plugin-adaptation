#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  printf 'Usage: %s OUTPUT_DIRECTORY\n' "$0" >&2
  exit 2
fi

root="$(cd -- "$(dirname -- "$0")/.." && pwd -P)"
mkdir -p -- "$1"
output="$(cd -- "$1" && pwd -P)"
stage="$(mktemp -d)"
trap 'rm -rf -- "$stage"' EXIT

plugin="$stage/dsh-plugin-adaptation"
cp -R -- "$root/plugins/dsh-plugin-adaptation" "$plugin"
cp -- "$root/LICENSE" "$plugin/LICENSE"
cp -- "$root/.github/workflows/dsh-compatibility.yml" \
  "$plugin/skills/dsh-plugin-adaptation/references/dsh-compatibility.yml"

version="$(node -p 'require(process.argv[1]).version' "$plugin/package.json")"
(
  cd -- "$plugin"
  zip -qr "$stage/dsh-plugin-adaptation-$version.zip" .
  npm pack --cache "$stage/npm-cache" --ignore-scripts --pack-destination "$stage"
)
mv -- "$stage/dsh-plugin-adaptation-$version.zip" "$output/"
mv -- "$stage/nakiripolaris-dsh-plugin-adaptation-$version.tgz" "$output/"
