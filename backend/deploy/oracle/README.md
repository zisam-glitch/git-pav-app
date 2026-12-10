# The API on one Oracle Cloud server (free)

This runs the whole backend on one Oracle Cloud "Always Free" server:

- the API;
- Postgres with PostGIS;
- Redis;
- the WhatsApp gateway for sign-in codes (OpenWA);
- Caddy, which gives the API its HTTPS address.

It is meant for **staging** first. Read "Before real patients" at the end
before you use it for production.

| File | What it does |
|---|---|
| `docker-compose.yml` | The five services and where their data lives (`/opt/pavdental/data`) |
| `Caddyfile` | HTTPS for the API's domain |
| `setup.sh` | Installs everything, then rebuilds and restarts; safe to run again |
| `backup.sh` | Nightly database backup, keeping 14 days (setup.sh schedules it) |
| `backend.env.example` | Where the API's own settings go on the server |

Only ports 80 and 443 face the internet. The database, Redis and the WhatsApp
gateway are reachable only inside the server.

## 1. Create the Oracle account

1. Sign up at oracle.com/cloud/free. Oracle asks for a card to check who you
   are; the Always Free resources don't charge it.
2. Choose **UK South (London)** as your home region. Free resources exist only
   in the home region, and London keeps patients' data in the UK. You can't
   change the home region later.
3. Optional, but recommended: upgrade the account to **Pay As You Go**. It
   still costs nothing within the free limits, and it stops Oracle reclaiming
   a free server that looks idle.

## 2. Create the server

In the Oracle console: **Compute → Instances → Create instance**.

1. **Image:** Canonical Ubuntu 24.04.
2. **Shape:** Ampere `VM.Standard.A1.Flex` with 2 OCPUs and 12 GB of memory.
   That is half the free Arm allowance, and leaves room for a second server.
   If Oracle says it is "out of capacity", try again later or in another
   availability domain. As a last resort, use `VM.Standard.E2.1.Micro` (1 GB);
   it works, slowly, with the swap that setup.sh adds.
3. **SSH keys:** upload your public key, or download the generated one.
4. Boot volume: the default 50 GB is fine. The free allowance is 200 GB.
5. Create it, then note its **public IP address**.

Then open the web ports. On the instance page, follow the subnet link to its
**security list**, and add two ingress rules:
- source `0.0.0.0/0`, TCP, destination port 80;
- source `0.0.0.0/0`, TCP, destination port 443.

## 3. Choose the API's address

Caddy needs a domain name that points at the server's IP address:

- **Your own subdomain**, for example `api-staging.pavdental.com`: add a DNS
  `A` record pointing at the server's IP address.
- **No DNS change:** use `sslip.io`, which answers with the IP written in the
  name. For IP `203.0.113.10` the domain is `203-0-113-10.sslip.io`.

## 4. Get the code onto the server

```bash
ssh ubuntu@SERVER_IP
sudo mkdir -p /opt/pavdental && sudo chown ubuntu /opt/pavdental
git clone git@github.com:zisam-glitch/git-pav-app.git /opt/pavdental/repo
```

The repository is private, so the server needs read access. Make a key on the
server:

```bash
ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519
cat ~/.ssh/id_ed25519.pub
```

Then add the printed key in GitHub, under the repository's **Settings → Deploy
keys**, with read access only.

## 5. First run and settings

```bash
cd /opt/pavdental/repo
sudo bash backend/deploy/oracle/setup.sh YOUR_API_DOMAIN
```

The first run does these things, then stops:
- installs Docker;
- adds swap;
- opens ports 80 and 443 in the server's own firewall;
- creates random database and Redis passwords;
- creates `/opt/pavdental/backend.env`.

Fill in that file next:

```bash
sudo nano /opt/pavdental/backend.env
```

Follow the steps at the top of the file. In short:
- paste every setting from the current Render staging service;
- leave out the six that the server sets itself;
- change `API_BASE_URL` to `https://YOUR_API_DOMAIN`;
- delete the `REPLACE_ME` line.

Then run the script again:

```bash
sudo bash backend/deploy/oracle/setup.sh
```

The first build takes a few minutes. Database migrations run on start. Check
that the API is up:

```bash
curl -s https://YOUR_API_DOMAIN/livez
```

## 6. Link the WhatsApp number

This needs PR #244 (WhatsApp sign-in codes) merged and on the server. Use a
spare number, not anyone's main one: WhatsApp can ban numbers used through
unofficial clients.

1. From your own computer, open a tunnel to the gateway's dashboard:
   `ssh -L 2785:127.0.0.1:2785 ubuntu@SERVER_IP`
2. Find the gateway's API key on the server. It is made on first start:
   `sudo cat /opt/pavdental/data/openwa/.api-key`
3. Open http://localhost:2785 on your computer and sign in with the key.
4. Create a session and start it.
5. Scan its QR code from the spare phone: **WhatsApp → Linked devices**. If
   you are asked to choose an engine, pick **Baileys**; it uses far less
   memory.
6. Add the key and the session's ID to `/opt/pavdental/backend.env`:
   ```
   OPENWA_API_KEY=...
   OPENWA_SESSION_ID=...
   ```
7. Run `setup.sh` again, then sign in to the app with a phone number to test
   it.

If the WhatsApp link is lost after `docker compose restart openwa`, the
gateway keeps its login somewhere other than `/app/data`. Report that, so the
mount in `docker-compose.yml` can be fixed.

## 7. Point everything at the new address

- **Staging app builds:** set the API URL in the EAS staging environment to
  `https://YOUR_API_DOMAIN`.
- **Stripe sandbox webhook:** set it to
  `https://YOUR_API_DOMAIN/api/payments/webhook`, with the same 17 events.
  If Stripe gives a new signing secret, copy it into `STRIPE_WEBHOOK_SECRET`.
- **Admin dashboard:** set its API address to the new domain.
- **Render:** keep the old staging API until the new one has been tested, then
  suspend it.

## Everyday tasks

| Task | Command (in `/opt/pavdental/repo`) |
|---|---|
| Deploy new code | `git pull && sudo bash backend/deploy/oracle/setup.sh` |
| Read the API's logs | `cd backend/deploy/oracle && sudo docker compose logs -f api` |
| See what is running | `cd backend/deploy/oracle && sudo docker compose ps` |
| Back up now | `sudo bash backend/deploy/oracle/backup.sh` |

To restore a backup into an empty database:

```bash
gunzip -c /opt/pavdental/backups/FILE.sql.gz | \
  sudo docker compose -f backend/deploy/oracle/docker-compose.yml exec -T postgres psql -U pavdental pavdental
```

## Before real patients

This setup works for production too, but these questions need answers first.
Some are decisions for the owner, and some may need legal advice:

- **Off-server backups.** The nightly backups sit on the same server. Copy
  them elsewhere every day, for example to Oracle Object Storage (20 GB free)
  in another region. Test a restore.
- **One server, no failover.** If it goes down, the app is down until it is
  fixed. Oracle's free tier has no uptime promise.
- **Data protection.** Patient health data on a server you manage yourself:
  - Is a data processing agreement with Oracle in place?
  - Is a UK region used? Do the data protection impact assessment and the
    privacy notice cover it?
  - Who applies security updates, and how quickly?

  Oracle encrypts disks at rest by default.
- **WhatsApp.** Replace OpenWA with the official WhatsApp Business API before
  launch, as planned.
