#!/usr/bin/env bash
# Idempotent repository settings for MichalWrzesinski/OlekTrain (git standard: merge commits only).
# Run by the owner; the agent does not change repository settings.
# Branch protection and environments need GitHub Pro for private repositories.
set -euo pipefail
REPO="${1:-MichalWrzesinski/OlekTrain}"

gh api -X PATCH "repos/$REPO" \
  -F allow_merge_commit=true -F allow_squash_merge=false -F allow_rebase_merge=false \
  -F delete_branch_on_merge=true -f merge_commit_title=PR_TITLE -f merge_commit_message=PR_BODY >/dev/null
gh api -X PUT "repos/$REPO/vulnerability-alerts" >/dev/null
gh api -X PUT "repos/$REPO/automated-security-fixes" >/dev/null || true

# Protect main: PR required, required check "check", no force push or deletion.
if ! gh api -X PUT "repos/$REPO/branches/main/protection" --input - >/dev/null <<'JSON'
{
  "required_status_checks": { "strict": true, "contexts": ["check"] },
  "enforce_admins": false,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
then
  echo "Branch protection unavailable on this plan; see AGENTS.md overrides." >&2
fi
echo "Settings applied to $REPO"
