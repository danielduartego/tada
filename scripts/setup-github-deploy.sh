#!/usr/bin/env bash
# One-time setup for deploys from GitHub Actions (TASK-030). Daniel runs this once on his Mac,
# signed in with `gcloud auth login` as a project owner. It is idempotent: run it again to
# add a role later; nothing is created twice.
#
#   bash scripts/setup-github-deploy.sh            # do it
#   bash scripts/setup-github-deploy.sh --dry-run  # print the gcloud commands only
#
# It creates:
#   1. a deploy service account with only the roles a deploy needs (each one explained below);
#   2. a Workload Identity pool + GitHub OIDC provider that accepts only tokens from
#      repo danielduartego/tada on refs/heads/main;
#   3. the binding that lets that repo (on main) act as the deploy service account.
# No JSON key is ever created. At the end it prints the repo variables for GitHub.
set -euo pipefail

PROJECT="${GCP_PROJECT:-mytada}"
REPO="danielduartego/tada"
BRANCH_REF="refs/heads/main"
SA_NAME="github-deploy"
POOL="github"
PROVIDER="tada-main"
SECRETS=(ELEVENLABS_API_KEY)

DRY=false
[ "${1:-}" = "--dry-run" ] && DRY=true

run() {
  if $DRY; then
    printf '+'; printf ' %q' "$@"; printf '\n'
  else
    "$@"
  fi
}
exists() { $DRY && return 1; "$@" >/dev/null 2>&1; }

SA="${SA_NAME}@${PROJECT}.iam.gserviceaccount.com"
if $DRY; then
  NUM="<project-number>"
else
  NUM="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
fi
# Accounts the functions deploy must act as: 2nd-gen functions run as the default compute
# account, and the Firebase CLI also checks the App Engine default account (the first
# deploy from Actions failed without it: "iam.serviceAccounts.ActAs on <project>@appspot").
RUNTIME_SAS=("${NUM}-compute@developer.gserviceaccount.com" "${PROJECT}@appspot.gserviceaccount.com")

# Project roles for the deploy account, and why each is needed.
ROLES=(
  "roles/firebaserules.admin"          # publish Firestore and Storage security rules
  "roles/datastore.indexAdmin"         # deploy firestore.indexes.json (indexes and the TTL field)
  "roles/firebasehosting.admin"        # release the admin and TV Hosting sites
  "roles/cloudfunctions.developer"     # create and update the Cloud Functions
  "roles/run.admin"                    # 2nd-gen functions are Cloud Run services; callables need their public invoker set
  "roles/artifactregistry.repoAdmin"   # the CLI reads and sets the cleanup policy on the functions' image repository
  "roles/cloudbuild.builds.viewer"     # read the function build's status and logs when a build fails
  "roles/cloudscheduler.admin"         # the syncKidsCalendar schedule (a Cloud Scheduler job)
  "roles/eventarc.developer"           # the kidNameVoice Firestore trigger (an Eventarc trigger)
  "roles/serviceusage.serviceUsageConsumer" # the CLI checks that the APIs it needs are on
  "roles/datastore.user"               # tracker:sync writes tracker/board; seed:content writes content/
)

echo "Project $PROJECT ($NUM), repo $REPO on $BRANCH_REF"

echo "== APIs for Workload Identity Federation"
run gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  --project "$PROJECT"

echo "== Deploy service account $SA"
if exists gcloud iam service-accounts describe "$SA" --project "$PROJECT"; then
  echo "exists"
else
  run gcloud iam service-accounts create "$SA_NAME" --project "$PROJECT" \
    --display-name "GitHub Actions deploy (tada)" \
    --description "Deploys from GitHub Actions on main via Workload Identity Federation. No keys."
fi

echo "== Project roles"
for role in "${ROLES[@]}"; do
  run gcloud projects add-iam-policy-binding "$PROJECT" \
    --member "serviceAccount:$SA" --role "$role" --condition None --quiet --format none
  echo "  $role"
done

echo "== Act as the functions' runtime accounts (only those)"
for rsa in "${RUNTIME_SAS[@]}"; do
  run gcloud iam service-accounts add-iam-policy-binding "$rsa" --project "$PROJECT" \
    --member "serviceAccount:$SA" --role roles/iam.serviceAccountUser --quiet --format none
  echo "  $rsa"
done

echo "== Secrets the functions bind (on each secret, not the project)"
for s in "${SECRETS[@]}"; do
  # accessor: read the version the function pins; viewer: the CLI checks the secret and its IAM.
  for role in roles/secretmanager.secretAccessor roles/secretmanager.viewer; do
    run gcloud secrets add-iam-policy-binding "$s" --project "$PROJECT" \
      --member "serviceAccount:$SA" --role "$role" --quiet --format none
  done
  echo "  $s"
done

echo "== Workload Identity pool $POOL and provider $PROVIDER"
if exists gcloud iam workload-identity-pools describe "$POOL" --project "$PROJECT" --location global; then
  echo "pool exists"
else
  run gcloud iam workload-identity-pools create "$POOL" --project "$PROJECT" --location global \
    --display-name "GitHub Actions"
fi

CONDITION="assertion.repository == '${REPO}' && assertion.ref == '${BRANCH_REF}'"
MAPPING="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref"
if exists gcloud iam workload-identity-pools providers describe "$PROVIDER" --project "$PROJECT" \
  --location global --workload-identity-pool "$POOL"; then
  # Keep the condition current if it ever changes here.
  run gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" --project "$PROJECT" \
    --location global --workload-identity-pool "$POOL" \
    --attribute-mapping "$MAPPING" --attribute-condition "$CONDITION"
else
  run gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --project "$PROJECT" \
    --location global --workload-identity-pool "$POOL" \
    --display-name "tada main branch" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "$MAPPING" --attribute-condition "$CONDITION"
fi

echo "== Let $REPO act as the deploy account"
run gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$PROJECT" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/${NUM}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${REPO}" \
  --quiet --format none

WIF="projects/${NUM}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}"
cat <<EOF

Done. Set these repo variables (Variables, not Secrets; none of them is secret):

  gh variable set GCP_PROJECT --repo $REPO --body "$PROJECT"
  gh variable set WIF_PROVIDER --repo $REPO --body "$WIF"
  gh variable set DEPLOY_SA --repo $REPO --body "$SA"
  grep '^VITE_' apps/admin/.env.local | grep -v VITE_USE_EMULATORS | gh variable set ADMIN_ENV --repo $REPO
  grep '^VITE_' apps/tv/.env.local | grep -v VITE_USE_EMULATORS | gh variable set TV_ENV --repo $REPO

Then: Actions › Deploy › Run workflow, target "tracker", to check the sign-in.
EOF
