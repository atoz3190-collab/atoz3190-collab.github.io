#!/usr/bin/env bash
# Deploy the NIA CREW G1 hub to GitHub Pages.
# Prerequisite: the public repo atoz3190-collab/atoz3190-collab.github.io exists (empty).
set -u
REPO="atoz3190-collab/atoz3190-collab.github.io"
URL="https://atoz3190-collab.github.io/"
cd "$(dirname "$0")" || exit 1

echo "== 1. repo =="
gh repo view "$REPO" --json name,visibility,url -q '"\(.name) \(.visibility) \(.url)"' || exit 1

echo "== 2. push =="
git remote remove origin 2>/dev/null
git remote add origin "https://github.com/$REPO.git"
git push -u origin main 2>&1 | tail -5

echo "== 3. enable Pages (main / root) =="
if gh api "repos/$REPO/pages" >/dev/null 2>&1; then
  echo "pages already configured:"
  gh api "repos/$REPO/pages" -q '{status:.status,url:.html_url,source:.source}'
else
  gh api -X POST "repos/$REPO/pages" \
    -H "Accept: application/vnd.github+json" \
    -f "source[branch]=main" -f "source[path]=/" 2>&1 | head -20
fi

echo "== 4. wait for the build =="
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 15 "$URL")
  echo "try $i: $code"
  [ "$code" = "200" ] && break
  sleep 10
done

echo "== 5. verify =="
curl -s -L --max-time 20 "$URL" | head -c 400
echo
echo "homepage: $URL"
