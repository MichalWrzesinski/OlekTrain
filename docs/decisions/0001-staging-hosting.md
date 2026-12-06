# 0001 Staging hosting for the web/PWA build

Status: ACCEPTED (2026-12-02, owner: option A, `olektrain.gitpush.app`); the host stays, its role changed by [0002](0002-pwa-first-production.md): since release 1.0.0 it is production and there is no separate staging

## Context

Staging is needed now: PWA installation, offline relaunch and orientation (CP-004) must be verified on real Android and iOS devices, which requires a public HTTPS origin. The game is a static build (`dist/`, ~1.5 MB precached): no server process, database, secrets at runtime, personal data or persistent files. Server needs: HTTPS, correct MIME type for `.webmanifest`, `Cache-Control: no-cache` for `index.html`, `sw.js` and the manifest, long caching for hashed `assets/*-xxxxxxxx.*`, the security headers and an SPA-free static layout.

The owner already runs a VPS (Debian 13, nginx with certbot) that serves static sites deployed from GitHub Actions with `rsync` to a key-restricted deploy user (GitPush, BlogWebhome, Webhome) and hosts Profilo staging on a `gitpush.app` subdomain.

## Options

|                 | A. Owner's existing VPS (recommended)                                                                                           | B. Cloudflare Pages                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cost            | No additional fixed cost (existing server); domain already owned                                                                | Free plan: 500 builds/month account-wide, 1 concurrent build ([limits](https://developers.cloudflare.com/pages/platform/limits/)); direct uploads from CI do not use the build quota |
| New commitments | None                                                                                                                            | New provider account and agreement (owner decision)                                                                                                                                  |
| Fit             | Same pattern as the owner's other static sites; full control of headers                                                         | Global CDN, per-PR preview URLs; headers via `_headers` file                                                                                                                         |
| Effort          | Owner, once, with sudo: DNS record, nginx vhost, certbot, deploy user restricted by `rrsync`; agent: workflow, headers, runbook | Owner: account, project, API token in repository secrets; agent: workflow and `_headers`                                                                                             |
| Limits          | Single server, no CDN; capacity shared with other sites                                                                         | Vendor limits (file count/size) far above this build                                                                                                                                 |

## Recommendation

Option A: `olektrain.gitpush.app` (provisional name, owner to confirm) on the existing VPS, deployed automatically after CI succeeds on `main`, with `X-Robots-Tag: noindex` and no password (the build contains no data, and HTTP authentication interferes with service-worker and PWA installation on iOS). Production remains a separate, human-approved step and its domain an open owner decision.

## Consequences

- Owner prepares the server side once (instructions in `docs/runbook.md` after the decision); deploy key and known-hosts go to repository secrets, never into chat or files.
- Staging becomes the place for device evidence (CP-004) and nonblocking increment reviews.
- Switching to a CDN later only changes the deploy step; the build is host-independent (`base: "./"`).
