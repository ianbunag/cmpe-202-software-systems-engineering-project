# Staging Environment

For an architectural overview, see the [High-Level Infrastructure Overview](HIGH_LEVEL_INFRASTRUCTURE_OVERVIEW.md).

## URLs

| Component | URL | Notes |
| :--- | :--- | :--- |
| **Frontend** | [https://staging.bayjbnb.ianbunag.dev](https://staging.bayjbnb.ianbunag.dev) | React Vite SPA via Nginx Alpine |
| **Backend** | [https://staging-api.bayjbnb.ianbunag.dev](https://staging-api.bayjbnb.ianbunag.dev) | Express API |
| **Database** | *Internal Docker network only* | MySQL 8.4 |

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

Database migrations can be run directly inside the staging container or dispatched via GitHub Actions:

#### Option A: Run inside staging container (SSH / EC2 Instance Connect)
```bash
cd /etc/bayjbnb-staging

# Run all migrations
docker compose exec -T backend npm run db:migrate:all

# Rollback one migration
docker compose exec -T backend npm run db:rollback
```

#### Option B: GitHub Actions Workflow (`db-migrate.yml`)
- **Automated via Terraform**: Triggered automatically during `terraform apply` when file hash changes are detected in `backend/migrations/*.js`.
- **Manual**: Navigate to **Actions** &rarr; **Database Migrations** &rarr; select command (`db:migrate:all`, `db:migrate`, `db:rollback`) &rarr; click **Run workflow**.

---

## CI/CD Workflows

### Deploy Staging (`deploy-staging.yml`)
- **Automatic**: Merging to `main` triggers `.github/workflows/deploy-staging.yml`. It runs pre-flight readiness checks, builds and pushes images to GHCR, and deploys via SSH.
- **Manual**: Navigate to **Actions** &rarr; **Deploy Staging** &rarr; click **Run workflow**.

> [!NOTE]
> For container registry setup, see [GitHub Container Registry (GHCR) Public Visibility in INFRASTRUCTURE.md](../INFRASTRUCTURE.md#4-github-container-registry-ghcr-public-visibility-one-time-setup).
