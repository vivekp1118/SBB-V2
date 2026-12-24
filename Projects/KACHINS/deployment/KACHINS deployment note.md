# KACHINS deployment note

Date: 2026-12-24. Server: EC2 `General-Server` (ap-south-1), public IP 13.126.0.218, Ubuntu.

## Engineering Brief

**System:** One EC2 host (3.7 GB RAM) already running nginx on 80/443 with Let’s Encrypt certificates, plus Docker containers for CampusMess and mtc. KACHINS is a Next.js app with PostgreSQL, shipped with a Dockerfile and `compose.prod.yml` / `compose.staging.yml`.

**Stated problem:** Deploy the KACHINS repo to the subdomain `kachins.tectonniix.in`. Later constraints: do not touch existing sites; deploy on the IP only.

**Root problem:** Make the app reachable and running on this server without affecting anything already running on it.

**Inherited complexity removed:**

- The subdomain. `tectonniix.in` has no DNS records (and `tectonixx.in` has none either), so a subdomain cannot work yet.
- Any nginx or certificate change. Your instruction ruled it out.
- Any new code. The repo already contains the whole deployment.

**Capability sweep:**

- Framework/platform: the repo’s own Docker Compose files already build the app, run migrations and start Postgres. Nothing to write.
- Edge/proxy: nginx would normally add the domain and HTTPS. Skipped, because existing sites must stay untouched.
- Network: a published container port plus an AWS security group rule gives IP access.
- Data: Postgres runs inside the stack with its own volume, so it cannot collide with the other databases.

**Ladder rung reached:** 2 (Configure). Only `.env` values change. No code, no new infrastructure.

**Approaches considered:**

| Approach | Code | Touches existing sites | HTTPS | Verdict |
| --- | --- | --- | --- | --- |
| New nginx vhost + Let’s Encrypt on a subdomain (as requested) | none | reloads the shared nginx | yes | Blocked: DNS missing, and you said not to touch existing sites |
| Publish container port 3300 on the IP | none | no | no | Chosen |
| Loopback only plus SSH tunnel | none | no | works as localhost | Kept as the way to use the admin panel |

**Reassessment:**

- Zoom out: no layer skipped. A managed host would be over-built for this.
- Attack: plain HTTP is the weakness. The admin session cookie is Secure-only, and the quote form uses `crypto.randomUUID`, which needs a secure context. Both fail on `http://IP`. The SSH tunnel avoids this because browsers treat `localhost` as secure.
- Delete test: removing this deployment breaks nothing else on the server.

**Decision:** Run the production compose stack as its own project (`kachins-prod`) and publish port 3300. The deciding reason is that it is isolated by construction (own network, volumes, database) and needs no change to anything existing.

**Reuse:** The pattern (one compose project per app, own DB, loopback or a single published port) fits the other apps on this host. Putting them all behind one HTTPS proxy is the shared capability, and it needs a domain first.

## What was done

1. Read the repo: Dockerfile, `compose.prod.yml`, `compose.staging.yml`, `docs/DEPLOYMENT.md`.
2. Inspected the server: running containers, listening ports, memory and disk, nginx and certbot setup, DNS for the candidate domains.
3. Edited only the KACHINS `.env` in `~/KECHINS/KACHINS`: switched `COMPOSE_FILE` to `compose.prod.yml` and set `APP_ORIGIN` to `https://kachins.tectonixx.com`. This was a guess at the domain, and the later commands replace it with the IP.
4. Ran `docker compose up -d --build`. Three containers were created in a new project, `kachins-prod`: `app`, `db` and `migrate`. `migrate` exited 0, and the app answered HTTP 200 at `127.0.0.1:3300/studio`.
5. Started the catalog seed (`catalog:seed`). I never saw it finish.
6. Tried to add a separate nginx site for the subdomain. Auto mode blocked that command, so it was not run, and I left nginx alone after your instruction.
7. Wrote the IP-only commands: bind to `0.0.0.0:3300`, set `APP_ORIGIN=http://13.126.0.218:3300`, open port 3300 in the security group. I started that command, but it was interrupted, so I do not know whether it ran.

Not touched: nginx configs, certificates, and the CampusMess and mtc containers. A WebFetch check at the time showed campusmess.in and mtc.tectonixx.com still loading.

## Still unverified

- Whether the seed completed.
- Whether the IP-binding command ran, and whether `docker compose ps` shows port `0.0.0.0:3300`.
- Whether the security group allows port 3300.
- Public reachability of `http://13.126.0.218:3300/studio`.

## Commands to finish and check

```bash
cd ~/KECHINS/KACHINS
sed -i '/^APP_BIND=/d;/^APP_PORT=/d;s#^APP_ORIGIN=.*#APP_ORIGIN=http://13.126.0.218:3300#' .env
printf 'APP_BIND=0.0.0.0\nAPP_PORT=3300\n' >> .env
docker compose up -d app
docker compose run --rm tools npm run catalog:seed
docker compose ps -a
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3300/studio
```

Then add an inbound rule for Custom TCP 3300 in the instance’s security group.

## Watch-outs

- Plain HTTP breaks admin login and the quote form. Use the SSH tunnel (`ssh -L 3300:127.0.0.1:3300 ubuntu@13.126.0.218`) with the owner invite link from `npm run admin:invite-owner`, or get a domain and HTTPS.
- Port 3300 is open to whatever the security group allows. Restrict it to your IP if the app is not public yet.
- Memory is tight at 3.7 GB with the other apps running. Watch `free -h` while the app builds and runs.
- The Postgres password in `.env` appeared on screen during the session. Rotate it if that is a concern.
- To get the subdomain later: create the DNS A record to 13.126.0.218, add one new nginx server block for it, and issue a certificate with certbot. This changes nothing for existing sites except one nginx reload.
