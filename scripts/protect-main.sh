#!/usr/bin/env bash
# Branch protection on main (TASK-031). Daniel runs this with his own GitHub login (an admin);
# the bot account can't, by design. Idempotent: it sets the whole protection each time.
#
#   bash scripts/protect-main.sh            # apply
#   bash scripts/protect-main.sh --dry-run  # print the request only
#
# Pull requests only, 1 approval, code owner review (TASK-032), stale approvals dismissed,
# the CI jobs, tests-first and deps (TASK-032) required (from GitHub Actions only) and up to date, no force pushes or deletion, admins included.
set -euo pipefail

REPO="danielduartego/tada"
ACTIONS_APP_ID=15368 # GitHub Actions: a check with the same name from elsewhere doesn't count
CHECKS=(
  "Lint"
  "Typecheck"
  "Unit tests"
  "Rules tests (emulators)"
  "Functions tests (emulators)"
  "Build"
  "tests-first"
  "deps"
)

checks_json=$(printf '{"context":"%s","app_id":'"$ACTIONS_APP_ID"'},' "${CHECKS[@]}")
BODY=$(cat <<EOF
{
  "required_status_checks": { "strict": true, "checks": [${checks_json%,}] },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "required_approving_review_count": 1,
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": true
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
EOF
)

if [ "${1:-}" = "--dry-run" ]; then
  echo "PUT repos/$REPO/branches/main/protection"
  echo "$BODY"
  exit 0
fi

# The token in GH_TOKEN (the bot's, in Claude Code sessions) isn't an admin: use Daniel's login.
env -u GH_TOKEN gh api --method PUT "repos/$REPO/branches/main/protection" --input - <<<"$BODY" >/dev/null
echo "main is protected:"
env -u GH_TOKEN gh api "repos/$REPO/branches/main/protection" \
  --jq '{reviews: .required_pull_request_reviews.required_approving_review_count, dismiss_stale: .required_pull_request_reviews.dismiss_stale_reviews, checks: [.required_status_checks.checks[].context], admins: .enforce_admins.enabled, force_pushes: .allow_force_pushes.enabled}'
