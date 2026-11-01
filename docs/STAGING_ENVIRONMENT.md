# Staging Environment

## URLs

| Component | URL | Port | Notes |
| :--- | :--- | :--- | :--- |
| **Frontend** | [https://staging.bayjbnb.ianbunag.dev](https://staging.bayjbnb.ianbunag.dev) | `3000` | React Vite SPA via Nginx Alpine |
| **Backend** | [https://staging-api.bayjbnb.ianbunag.dev](https://staging-api.bayjbnb.ianbunag.dev) | `3001` | Express API |
| **Database** | *Internal Docker network only* | `3306` | MySQL 8.4 |

SSL terminates globally at AWS CloudFront via ACM. Staging configuration is stored in AWS Secrets Manager (`bayjbnb/staging/env`).

---

## Terminal Access (EC2 Instance Connect)

1. Open the [AWS Management Console](https://console.aws.amazon.com) in region **US West (N. California) `us-west-1`**.
2. Go to **EC2** &rarr; **Instances** &rarr; select **`bayjbnb-staging`**.
3. Click **Connect** &rarr; select **EC2 Instance Connect** (user: `ubuntu`) &rarr; click **Connect**.

---

## Viewing Logs

### Container Logs
```bash
cd /etc/bayjbnb-staging

# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f mysql
```

### Deployment & Bootstrap Logs
```bash
# Ansible deployments
tail -f /tmp/ansible.log

# Instance bootstrap / startup script
tail -f /var/log/user-data.log
```

---

## Server Operations

### Deploy Latest Changes Manually
Pulls new images, syncs secrets from AWS Secrets Manager, and runs pending migrations:
```bash
/usr/local/bin/ansible-docker-user.sh
```

### Container Status
```bash
cd /etc/bayjbnb-staging
docker compose ps
```

### Database Migrations
```bash
cd /etc/bayjbnb-staging

# Run migrations
docker compose exec -T backend npm run db:migrate:all

# Rollback one migration
docker compose exec -T backend npm run db:rollback
```

---

## Make Container Images Public (One-Time Setup)

Change both packages to **Public** so EC2 can pull them without credentials:

1. **[Backend Package Settings](https://github.com/users/ianbunag/packages/container/package/cmpe-202-backend/settings)** &rarr; **Danger Zone** &rarr; **Change package visibility** &rarr; select **Public**.
2. **[Frontend Package Settings](https://github.com/users/ianbunag/packages/container/package/cmpe-202-frontend/settings)** &rarr; **Danger Zone** &rarr; **Change package visibility** &rarr; select **Public**.

---

## CI/CD Deployment

- **Automatic**: Merging to `main` triggers `.github/workflows/deploy-staging.yml`. It runs pre-flight readiness checks, builds and pushes images to GHCR, and deploys via SSH.
- **Manual**: Navigate to **Actions** &rarr; **Deploy Staging** &rarr; click **Run workflow**.
