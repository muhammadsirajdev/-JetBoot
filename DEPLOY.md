# Deploy JetBoot on AWS EC2

The result is JetBoot at **https://jetboot.sirajkazim.tech**, on one server. The portfolio at sirajkazim.tech is not affected.

## 1. Create the server

EC2 → **Launch instance**:

| Setting | Value |
|---|---|
| Image | Ubuntu Server 24.04 LTS, **64-bit (x86)** |
| Type | `t3.medium` (4 GB memory; smaller ones run out) |
| Key pair | Create one and keep the `.pem` file safe |
| Storage | 30 GB gp3 |
| Security group | SSH (22) from **My IP**; HTTP (80) and HTTPS (443) from **Anywhere** |

Then EC2 → **Elastic IPs** → allocate one and associate it with the instance. Without it the address changes whenever the server stops.

## 2. Point the subdomain at it

The DNS of sirajkazim.tech is managed by Vercel. In the Vercel dashboard open **Domains** → **sirajkazim.tech** → **DNS Records** and add one record. Leave the existing ones alone.

| Type | Name | Value |
|---|---|---|
| A | `jetboot` | your Elastic IP |

Continue when `nslookup jetboot.sirajkazim.tech` shows that IP. Until then it shows Vercel's addresses.

## 3. Prepare the server

```bash
ssh -i your-key.pem ubuntu@YOUR_ELASTIC_IP

# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu

# 2 GB of swap, so the build has room
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

exit   # log in again so the docker permission applies
```

## 4. Get the code and fill in the settings

```bash
git clone YOUR_REPOSITORY_URL jetboot
cd jetboot
cp .env.production.example .env
chmod 600 .env
nano .env
```

Run `openssl rand -hex 32` three times for the two passwords and `NEXTAUTH_SECRET`. The OpenAI and AWS values are the ones in `nextjs-app/.env` on your PC. Never commit `.env`.

## 5. Start

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The first build takes several minutes. Open https://jetboot.sirajkazim.tech and create your workspace at `/register`. Don't load the demo data here: its passwords are public.

## Everyday commands

Run these in the `jetboot` folder.

| Task | Command |
|---|---|
| See what's running | `docker compose -f docker-compose.prod.yml ps` |
| Read logs | `docker compose -f docker-compose.prod.yml logs -f app worker` |
| Update after `git pull` | `docker compose -f docker-compose.prod.yml up -d --build` |
| Free old build space | `docker system prune -f` |
| Back up the database | `sh scripts/backup.sh` |

**Never add `-v` to `docker compose down`.** It deletes the database.

For a daily backup at 3:00, run `crontab -e` and add:

```
0 3 * * * cd /home/ubuntu/jetboot && sh scripts/backup.sh >> backups/backup.log 2>&1
```

Create the folder first with `mkdir -p backups`. Backups are stored on the same server, so copy them somewhere else now and then:
`scp -i your-key.pem "ubuntu@YOUR_ELASTIC_IP:jetboot/backups/*.dump" .`

To restore one:

```bash
docker compose -f docker-compose.prod.yml stop app worker
docker compose -f docker-compose.prod.yml exec -T postgres pg_restore -U postgres -d saas_chatbot --clean --if-exists < backups/FILE.dump
docker compose -f docker-compose.prod.yml start app worker
```

## If something goes wrong

| Problem | Check |
|---|---|
| Site doesn't open, or a certificate error | DNS shows the right IP, ports 80 and 443 are open, then `logs caddy` |
| "set it in .env" | A value in `.env` is empty |
| Document stays on Waiting | `logs worker` |
| Upload fails | The AWS values, then `logs app` |
| Changed `POSTGRES_PASSWORD` and the app can't connect | The password is set only when the database is first created. Put the old one back |
