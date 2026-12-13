# Deploying GSN on a Contabo VPS

One server runs everything with Docker:
- **app**: the GSN website;
- **db**: Postgres 16, kept in a Docker volume;
- **caddy**: free automatic HTTPS for your domain, club subdomains and clubs' own verified domains;
- **cron**: runs the billing job hourly, which handles pending payments, renewals and payouts.

Uploaded photos and videos are kept in a Docker volume on the server's disk.

## 1. Choose and order the server
- A Cloud VPS with at least 4 vCPU and 8 GB RAM (around "VPS 20"), running Ubuntu 24.04.
- Choose the region nearest your fans.
- Add your SSH key when ordering.

## 2. Point your domain at the server
At your domain provider, add these DNS records using the server's IP address:

| Type | Name | Value |
|---|---|---|
| A | `@` | server IP |
| A | `www` | server IP |
| A | `*` | server IP (for club sites at `club.yourdomain`) |
| A | `cname` | server IP (clubs point their own domains here) |

## 3. Prepare the server
SSH in as root and run:
```bash
apt update && apt -y upgrade
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
git clone https://github.com/Megamind33-tech/Mr-nice.git /opt/gsn
```
This installs Docker, opens only SSH and web traffic in the firewall, and downloads GSN to `/opt/gsn`.

## 4. Configure
```bash
cd /opt/gsn/tournament-platform/deploy
cp .env.example .env && chmod 600 .env
openssl rand -hex 32   # run once for each of DB_PASSWORD, PAYMENTS_ENCRYPTION_KEY and CRON_SECRET
nano .env
```
Fill in every value in `.env`.
- Keep `PAYMENTS_ENCRYPTION_KEY` safe and never change it. It encrypts the payment provider keys stored in the database; if it changes, those keys can no longer be read.
- On a **staging** server only, set `PAYMENTS_TEST_MODE=1` and `PAYMENTS_TEST_SECRET` to enable the fake test checkout.
- On the **live** server, leave both unset.

## 5. Start
```bash
docker compose --env-file .env up -d --build
docker compose ps   # app and db should say "healthy"
```
- The database tables are created automatically on first start.
- Open `https://yourdomain`. The HTTPS certificate is issued on the first visit.
- Sign up with an email address listed in `ADMIN_EMAILS`. That account is an admin.
- In **Admin → Payments**, enter the PayPal and Lenco keys. Use sandbox keys on staging and live keys on the live server.

## 6. Update to a new version
```bash
cd /opt/gsn && git pull && cd tournament-platform/deploy && docker compose --env-file .env up -d --build
```
Database changes are only ever additions, and they apply automatically on start.

## 7. Backups (do this before taking real money)
Back up the database every night. This command adds a daily 02:30 job to the server's crontab:
```bash
mkdir -p /opt/backups
(crontab -l; echo '30 2 * * * cd /opt/gsn/tournament-platform/deploy && docker compose exec -T db pg_dump -U gsn gsn | gzip > /opt/backups/gsn-$(date +\%F).sql.gz && find /opt/backups -mtime +14 -delete') | crontab -
```
- This keeps 14 days of database backups.
- Also copy `/opt/backups` and the uploads volume off the server regularly, for example with Contabo Object Storage or Backup Space. Run `docker volume inspect deploy_uploads` to see where the uploads are stored.

## 8. Useful commands
```bash
docker compose logs -f app       # live app log
docker compose logs cron         # billing job runs
docker compose restart app
```

## What was checked before shipping this
The same Docker setup was built and started in a test environment:
- the app and the database came up healthy;
- all 62 database changes applied (148 tables);
- the home page was served over HTTPS through Caddy;
- the billing job authenticated;
- certificate requests for unknown domains were refused;
- the fake test checkout was switched off in production mode.

## The Sportswear Studio (kit editor)

Clubs design kits in the Sportswear Studio, the Okarin Kit Editor fork. It is a separate GPL-3.0 app, so it runs as its own service and GSN opens it full screen at `/kit-studio`.

1. Clone it next to this repository: `git clone https://github.com/Megamind33-tech/sportswear-studio` (so it sits at `../../../sportswear-studio` from this folder, or set `STUDIO_DIR`).
2. Add a DNS A record for `studio.<your domain>` pointing at the server.
3. Set `KIT_STUDIO_URL=https://studio.<your domain>` in `.env`.
4. `docker compose --env-file .env up -d --build`. The studio's first start installs and builds, which takes a few minutes.
