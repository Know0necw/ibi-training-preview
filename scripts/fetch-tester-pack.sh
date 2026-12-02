#!/usr/bin/env bash
# Unpack the IBI tester content pack (official non-restricted videos under 100 MB,
# Ruffle, TSA Hazmat course, TSA handouts) into the site root.
# Preferred source: a private GitHub Release on Know0necw/ibi-training-preview
# (single zip, or split .part00, .part01, ... assets).
# Fallback: TESTER_PACK_URL pointing at a zip.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
TAG="${TESTER_PACK_TAG:-ibi-tester-pack-v1.6}"
REPO="${TESTER_PACK_REPO:-Know0necw/ibi-training-preview}"
ASSET="${TESTER_PACK_ASSET:-IBI-Training-Tester-Pack-v1.6.zip}"

need() { test -f "$1"; }

if need vendor/ruffle/ruffle.js && need external/tsa-hazmat/play.html && need "videos/Backing.mp4"; then
  echo "Tester content pack is already present."
  exit 0
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pack="$work/pack.zip"

download_github_release() {
  local token="$1"
  local api="https://api.github.com/repos/${REPO}/releases/tags/${TAG}"
  echo "Downloading ${ASSET} from GitHub Release ${TAG}..."
  local json
  json="$(curl -fsSL -H "Authorization: Bearer ${token}" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" "$api")"
  python3 - "$json" "$ASSET" "$pack" "$token" << 'PY'
import json, os, sys, urllib.request
release = json.loads(sys.argv[1])
name, dest, token = sys.argv[2], sys.argv[3], sys.argv[4]
asset = next((a for a in release.get("assets") or [] if a.get("name") == name), None)
if not asset:
    sys.stderr.write("Release asset %s not found.\n" % name)
    sys.exit(1)
req = urllib.request.Request(asset["url"], headers={
    "Authorization": "Bearer " + token,
    "Accept": "application/octet-stream",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "ibi-training-preview-build"
})
with urllib.request.urlopen(req) as r, open(dest, "wb") as f:
    while True:
        chunk = r.read(1024 * 1024)
        if not chunk:
            break
        f.write(chunk)
print("Downloaded", dest, "bytes", os.path.getsize(dest))
PY
}

download_github_release_parts() {
  local token="$1"
  local api="https://api.github.com/repos/${REPO}/releases/tags/${TAG}"
  echo "Looking for split assets ${ASSET}.part* on GitHub Release ${TAG}..."
  local json
  json="$(curl -fsSL -H "Authorization: Bearer ${token}" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" "$api")"
  python3 - "$json" "$ASSET" "$pack" "$token" << 'PY'
import json, os, sys, urllib.request
release = json.loads(sys.argv[1])
prefix, dest, token = sys.argv[2] + ".part", sys.argv[3], sys.argv[4]
assets = [a for a in (release.get("assets") or []) if a.get("name", "").startswith(prefix)]
assets.sort(key=lambda a: a["name"])
if not assets:
    sys.stderr.write("No split assets named %s* found.\n" % prefix)
    sys.exit(2)
print("Found", len(assets), "parts")
with open(dest, "wb") as out:
    for a in assets:
        print("Downloading", a["name"], "...")
        req = urllib.request.Request(a["url"], headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/octet-stream",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "ibi-training-preview-build"
        })
        with urllib.request.urlopen(req) as r:
            while True:
                chunk = r.read(1024 * 1024)
                if not chunk:
                    break
                out.write(chunk)
print("Joined pack bytes", os.path.getsize(dest))
PY
}

if [[ -n "${GITHUB_TOKEN:-}" || -n "${GH_TOKEN:-}" ]]; then
  tok="${GITHUB_TOKEN:-$GH_TOKEN}"
  if ! download_github_release "$tok"; then
    echo "Single release asset not found; trying split parts..."
    download_github_release_parts "$tok"
  fi
elif [[ -n "${TESTER_PACK_URL:-}" ]]; then
  echo "Downloading tester pack from TESTER_PACK_URL..."
  curl -fL --retry 5 --retry-delay 2 -o "$pack" "$TESTER_PACK_URL"
else
  echo "Tester content pack is missing and no source is configured." >&2
  echo "Set GITHUB_TOKEN (and optionally TESTER_PACK_TAG=$TAG) or TESTER_PACK_URL." >&2
  exit 1
fi

python3 - "$pack" "$ROOT" << 'PY'
import zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
z.extractall(sys.argv[2])
print("Unpacked", len(z.namelist()), "files")
PY

need vendor/ruffle/ruffle.js
need external/tsa-hazmat/play.html
need "videos/Backing.mp4"
echo "Tester content pack is ready."
