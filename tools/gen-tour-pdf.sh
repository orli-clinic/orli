#!/usr/bin/env bash
# Prints tour.html into assets/tour/orli-tour.pdf: every slide one A4
# landscape page, every film on its finished picture (tour.html?print and
# tour.css's print block). Rerun whenever the tour's copy or a film changes.
#
#   python -m http.server 8899 &      # from the site root, as for any check
#   tools/gen-tour-pdf.sh             # or: tools/gen-tour-pdf.sh http://host:port
#
# Needs Chrome or Chromium; set CHROME to its path if it is not found.
set -euo pipefail

base="${1:-http://localhost:8899}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/assets/tour/orli-tour.pdf"

chrome="${CHROME:-}"
if [ -z "$chrome" ]; then
  for c in \
    "/c/Program Files/Google/Chrome/Application/chrome.exe" \
    "/c/Program Files (x86)/Google/Chrome/Application/chrome.exe" \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "$(command -v google-chrome 2>/dev/null || true)" \
    "$(command -v chromium 2>/dev/null || true)"; do
    if [ -n "$c" ] && [ -x "$c" ]; then chrome="$c"; break; fi
  done
fi
[ -n "$chrome" ] || { echo "Chrome not found; set CHROME=/path/to/chrome" >&2; exit 1; }

mkdir -p "$(dirname "$out")"
# Chrome on Windows wants a Windows path for the output file.
target="$out"
if command -v cygpath >/dev/null 2>&1; then target="$(cygpath -w "$out")"; fi

"$chrome" --headless=new --disable-gpu --no-pdf-header-footer --window-size=1123,794 \
  --force-prefers-reduced-motion --virtual-time-budget=8000 \
  --print-to-pdf="$target" "$base/tour.html?print"

echo "Wrote $out"
