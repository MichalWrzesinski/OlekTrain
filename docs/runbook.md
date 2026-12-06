# Runbook

## Environments

| Environment | URL                                       | Deployed by                                                        | Contents                            |
| ----------- | ----------------------------------------- | ------------------------------------------------------------------ | ----------------------------------- |
| Production  | https://olektrain.gitpush.app (`noindex`) | _Deploy staging_ workflow after CI succeeds on `main`, or manually | The `dist/` artifact of that CI run |

Decisions: [ADR 0001](decisions/0001-staging-hosting.md), [ADR 0002](decisions/0002-pwa-first-production.md): since release 1.0.0 the former staging site is production, and there is no separate staging. The workflow, secrets, server paths and the `infra/staging/` files keep the name `staging`. The site still sends `noindex` (search engines skip it); dropping it is an owner change to the nginx file and the smoke test. The site is static: no processes, database, runtime secrets or backups on the server. The owner's VPS (Debian, nginx, certbot) is shared with other sites.

## One-time staging setup (owner, with sudo)

`SERVER` is the VPS address and `you` your sudo account. Run from the repository folder on your computer.

1. **DNS:** an `A` (and `AAAA` if the server has IPv6) record `olektrain.gitpush.app` → `SERVER`. Check: `dig +short olektrain.gitpush.app`.
2. **Deploy key** (on your computer; the private key goes only to GitHub):
   ```bash
   ssh-keygen -t ed25519 -N "" -C "github-actions-olektrain-staging" -f olektrain-staging-deploy
   ```
3. **Deploy user and directory** — creates `deploy-olektrain` (locked password, no sudo) whose key may only write into `/srv/OlekTrain` through `rrsync`, and `/srv/OlekTrain` (group `www-data`); stops without changes if either already exists:
   ```bash
   scp infra/staging/setup-server.sh infra/staging/nginx-olektrain-bootstrap.conf you@SERVER:/tmp/
   ssh -t you@SERVER "sudo bash /tmp/setup-server.sh \"$(cat olektrain-staging-deploy.pub)\""
   ```
   If `/etc/ssh/sshd_config` has an `AllowUsers` line, add `deploy-olektrain` and reload sshd.
4. **Check the shared nginx first** — `http2 on;` needs nginx 1.25.1+, and the two certbot files must exist (if one is missing, remove its line from `infra/staging/nginx-olektrain.conf` before step 6):
   ```bash
   ssh you@SERVER 'nginx -v; ls /etc/letsencrypt/options-ssl-nginx.conf /etc/letsencrypt/ssl-dhparams.pem; ls /etc/nginx/sites-enabled/'
   ```
5. **Certificate** — a temporary HTTP-only site lets certbot issue it without editing any site file (`certonly`); the site is removed again if the nginx test fails:
   ```bash
   ssh -t you@SERVER 'sudo cp /tmp/nginx-olektrain-bootstrap.conf /etc/nginx/sites-available/OlekTrain && sudo ln -sfn /etc/nginx/sites-available/OlekTrain /etc/nginx/sites-enabled/OlekTrain && { sudo nginx -t && sudo systemctl reload nginx; } || { sudo rm -f /etc/nginx/sites-enabled/OlekTrain && sudo nginx -t && echo "OlekTrain site removed again"; }'
   ssh -t you@SERVER 'sudo certbot certonly --nginx -d olektrain.gitpush.app'
   ```
6. **Final site** — the same command installs or updates it later (header changes): the previous file is saved and restored automatically if the test fails, so a broken file never stays (a failed reload at the next certificate renewal would stop every site); then a renewal dry run:
   ```bash
   scp infra/staging/nginx-olektrain.conf you@SERVER:/tmp/
   ssh -t you@SERVER 'f=/etc/nginx/sites-available/OlekTrain && sudo cp "$f" "$f.previous" && sudo cp /tmp/nginx-olektrain.conf "$f" && { sudo nginx -t && sudo systemctl reload nginx; } || { sudo cp "$f.previous" "$f" && sudo nginx -t && echo "previous OlekTrain site restored"; }'
   ssh -t you@SERVER 'sudo certbot renew --dry-run --cert-name olektrain.gitpush.app'
   ```
7. **GitHub secrets** (repository folder, `gh` logged in). Compare the `ssh-keyscan` fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the server first:
   ```bash
   gh secret set STAGING_SSH_HOST --body "SERVER"
   base64 < olektrain-staging-deploy | tr -d '\n' | gh secret set STAGING_SSH_KEY_BASE64
   ssh-keyscan -t ed25519 SERVER | gh secret set STAGING_SSH_KNOWN_HOSTS
   ```
   Then delete `olektrain-staging-deploy` and `olektrain-staging-deploy.pub` from your computer.
8. **First deployment:** Actions → _Deploy staging_ → _Run workflow_ (defaults to the head of `main`). Afterwards every merge to `main` deploys after CI.

Until the secrets exist the workflow skips the deployment with a warning instead of failing.

### Secret scope (risk awaiting the owner's acceptance, now for production)

The deploy key is a repository secret: on the current GitHub plan private repositories have no environments, so a workflow edited on another branch could read it. Compensation: the key can only write files into `/srv/OlekTrain` (`rrsync -wo`, `restrict`, no shell, no sudo), the site holds no player data (boards stay on the players' devices), and the workflow itself deploys only from `main` and only CI artifacts. Since 1.0.0 the key writes to production, so the owner should accept this risk again or close it. With GitHub Pro (or a public repository), move the secrets into a `staging` environment limited to `main` and add `environment: staging` to the job:

```bash
gh api -X PUT repos/MichalWrzesinski/OlekTrain/environments/staging -F 'deployment_branch_policy[protected_branches]=false' -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/MichalWrzesinski/OlekTrain/environments/staging/deployment-branch-policies -f name=main
```

## How a deployment works

1. Runs after _CI_ succeeds for a push to `main` (or manually with a commit on `main`). An automatic run whose commit is no longer the head of `main` is skipped; runs never overlap (`deploy-staging` concurrency group, nothing cancelled).
2. Downloads that CI run's `olektrain-web-<sha>` artifact and checks that `index.html` carries the commit in `olektrain-version`; source maps are not uploaded.
3. Uploads in two phases with `rsync` to the key-restricted user: first everything except `index.html`, `sw.js` and `manifest.webmanifest`, then the full tree with `--delete-after`; files are `644` and directories `755` (`-p` also corrects earlier uploads), so nginx can read them whatever their group. Visitors therefore never receive entry files pointing to assets that are not there yet; installed PWAs keep their own cached version until the player accepts the update.
4. Smoke test over HTTPS (bash with `pipefail`; every checked file must answer 200, because nginx adds its headers to error responses too): the page serves this commit; the bundle, stylesheet, a title image and an icon load; `noindex` and HSTS headers; `sw.js` is `no-cache`; the manifest has `application/manifest+json`; hashed assets are `immutable`; HTTP redirects to HTTPS.

## Release

A release is the `main` commit that CI deployed, with the version in `package.json` (bumped in the release PR) and an annotated tag on that commit:

```bash
git tag -a v1.0.0 -m "OlekTrain 1.0.0" <merge commit on main>
git push origin v1.0.0
```

## Rollback (production)

Run _Deploy staging_ manually with the last good commit on `main` (Actions → _Deploy staging_ → _Run workflow_ → `sha`). Its CI artifact is kept for 30 days; for older commits, re-run CI on that commit first. Installed PWAs pick the rollback up like any update.

## Troubleshooting

- `Permission denied (publickey)`: the secret key does not match `authorized_keys`, or `AllowUsers` excludes `deploy-olektrain`.
- `Host key verification failed`: `STAGING_SSH_KNOWN_HOSTS` is missing or outdated; repeat the `ssh-keyscan` step after checking the fingerprint.
- Browsers that saw a 403/404 before the 2026-12-03 nginx fix may hold it in cache for a hashed file; a hard reload (or clearing site data) fixes it.
- Smoke test fails on headers: the live nginx file differs from `infra/staging/nginx-olektrain.conf` (`sudo nginx -T | grep -A60 olektrain`); reinstall it with step 6.
