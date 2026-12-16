#!/bin/sh
# Netlify "ignore" command (docs/deployment.md, decision 0020). Netlify skips the build
# when this exits 0 and builds on any other exit code.
#
# Every production deploy uses credits on Netlify's free plan, so each app builds only
# when one of the paths given as arguments changed since its last build. With nothing to
# compare against (the first deploy, or "Retry deploy" of the same commit) it builds.
[ -n "$CACHED_COMMIT_REF" ] && [ "$CACHED_COMMIT_REF" != "$COMMIT_REF" ] || exit 1
git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- "$@"
