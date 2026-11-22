# AWS Connection And Cost Boundaries

Verified November 22, 2026. The website is local-first; the server has a working identity-check path, but the currently cached SSO session is expired and the profile must be renewed before another live check or any provisioning attempt.

## Verified Access

- Identity Center account: USM-TS-WeThree-25, account ID `833068513438`.
- AWS CLI profile: `trustory`; SSO session: `trustory-hub`.
- Assigned role selected: `msaih_IsbUsersPS`, rather than the separate assigned admin role. Effective IAM permissions have not been audited; do not describe the role itself as read-only.
- Region fixed to `us-east-1` for the app check.
- Earlier local endpoint verification returned `connected: true`, the expected account/role, and `cloudProcessing: false`. The latest CLI retry reached the AWS SSO flow but failed because the token was expired and refresh could not complete.
- Credentials remain in the local AWS CLI's temporary SSO cache, outside the repository and browser. No long-lived access key was created.

Renew a session with `aws sso login --profile trustory`. Then open settings and select **Check connection**. The app does not invoke login or request credentials itself.

## What The App Does

`GET /api/aws/status` executes only `aws sts get-caller-identity`. It has a 12-second subprocess timeout, one configured AWS attempt, a 30-second process-local result cache and shared concurrent request handling. Page load and opening settings do not query AWS. The browser receives only sanitized status metadata. Disconnected, expired and failed checks leave local review available.

The server binds to loopback, rejects foreign Host headers and foreign Origin headers on the status endpoint, serves an explicit static file allowlist and rejects write methods. This is not a multi-user production authentication system. Temporary SSO expiration requires the owner to sign in again.

Optional environment overrides: `TRUSTORY_AWS_PROFILE`, `TRUSTORY_AWS_ACCOUNT`, and `PORT`. No client-side credential configuration is supported.

## Costs And Guardrails

- No resources, buckets, instances, inference endpoints, transcription jobs, uploads, paid processing, Marketplace subscriptions, IAM changes or budget settings were created by this connection work. The user's stated availability of at least $1,000 in credits is not treated as a configured budget or permission to enable unrestricted processing.
- Cloud processing is disabled in the code path, not merely hidden in the UI. There is no connected S3/Transcribe/Bedrock processing implementation.
- The account console showed approximately $29 in current-month costs before this work deployed anything. That is an existing account observation, not an app cost, forecast or itemized billing reconciliation.
- The budget query returned no visible budget records. A prior Hub message describes a $1,000 allocation per use case; that is not evidence of a configured budget alarm or enforceable spending cap.
- No zero-total-bill or hard-cap guarantee is made for the shared account. Existing resources or support charges may continue independently.

Before enabling paid processing, agree on a small numeric app budget with the account owner, verify billing permissions and existing charges, configure authorized alerts and review service-level limits. Prefer local processing for the current offline demo. Avoid always-on compute and do not change shared account settings or delete existing resources without specific approval. Any estimate must identify region, volume, model/service and current pricing rather than relying on a generic free-tier claim.

## Remaining

There is no cloud deployment, cloud media storage, AI service integration or verified billing cap. The read-only nature of the current app operation does not restrict what the assigned IAM role might permit. Preserve public/synthetic-only use until the Hub approves different data handling.
