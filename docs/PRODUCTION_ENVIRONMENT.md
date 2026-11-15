# Production Environment

For an architectural overview, see the [High-Level Infrastructure Overview](HIGH_LEVEL_INFRASTRUCTURE_OVERVIEW.md).

## URLs

| Component | URL | Notes |
| :--- | :--- | :--- |
| **Frontend** | [https://bayjbnb.ianbunag.dev](https://bayjbnb.ianbunag.dev) | React Vite SPA via AWS S3 & CloudFront CDN |
| **Backend** | [https://bayjbnb-api.ianbunag.dev](https://bayjbnb-api.ianbunag.dev) | Express API on AWS ECS Fargate tasks behind Application Load Balancer |
| **Database** | `rds.bayjbnb.ianbunag.dev` | Managed AWS RDS MySQL 8.4 instance |

---

## Master Killswitch (`enable_production`)

Production infrastructure is governed by the `enable_production` flag defined in [`terraform/locals.tf`](../terraform/locals.tf):

```hcl
locals {
  enable_production = true
}
```

- **`enable_production = false`**: Acts as a **master killswitch**. Running `terraform apply` cleanly tears down all production compute resources (ECS Fargate tasks, ECS Cluster, Application Load Balancer, Target Groups, Auto Scaling policies, and Cloudflare DNS records) reducing production compute cost to **$0.00**. Base networking (VPC/subnets), shared RDS, and Secrets Manager shells are preserved.
- **`enable_production = true`**: Re-provisions and restores the complete production stack with desired capacity.

---

## CI/CD & Deployment Model

> [!IMPORTANT]
> **Builds on merge to `main` are NEVER automatically deployed to production.**
> Production releases require an intentional Terraform deployment (`terraform apply`).

### 1. Build Workflows (Run on Merge to `main`)

| Workflow | Trigger | Artifact / Output | Deployment |
| :--- | :--- | :--- | :--- |
| **`build-backend.yml`** | Push/merge to `main` with changes in `backend/**` | Container image tagged `latest` pushed to GitHub Container Registry (`ghcr.io/ianbunag/cmpe-202-backend:latest`) | **Never automatically deployed.** Pushed to registry only. |
| **`build-production-frontend.yml`** | Push/merge to `main` with changes in `frontend/**` | Compiled Vite production distribution artifact uploaded as `frontend-production-dist` | **Never automatically deployed.** Uploaded as CI artifact only. |

### 2. Manual Deployment via Terraform (`terraform apply`)

Production deployments are performed intentionally by running Terraform from the deployment workstation or bastion:

1. **Backend Deployment**:
   - Terraform queries the OCI registry at `ghcr.io` for the latest immutable digest (`@sha256:...`) of `cmpe-202-backend:latest` anonymously without PAT dependencies.
   - If a new digest is found, Terraform updates `aws_ecs_task_definition.prod_backend`.
   - AWS ECS initiates a zero-downtime rolling update, deploying new Fargate tasks, waiting for them to pass the `/version` health checks, and draining old tasks.

2. **Frontend Deployment**:
   - Terraform checks the latest `frontend-production-dist` artifact from GitHub Actions.
   - It compares `commitSha` and `buildTime` in `version.json` against the current S3 deployment to avoid redundant uploads.
   - If changed, it syncs the compiled assets to S3 with `--delete` (pruning orphaned files) and automatically dispatches a CloudFront cache invalidation (`/*`).

---

## Deployment Lifecycle (The 3-Phase Rule)

Every production release follows the same 3-phase lifecycle. Individual releases simply skip any phase that isn't required for their change type:

| Phase | Action | Purpose & Rules |
| :--- | :--- | :--- |
| **Phase 1: Pre-populate Secrets** | Run `terraform apply` | **Only if env/secrets changed.** Updates GitHub secrets (for Vite compile-time) and AWS Secrets Manager (for backend runtime). |
| **Phase 2: Build & Version on `main`** | Merge to `main` & wait for CI | **Only if code/migrations changed.** CI builds frontend dist, backend container image, and lands migrations on `main`. *(If only frontend env changed, manually dispatch build).* |
| **Phase 3: Deploy to Production** | Run `terraform apply` | **Always required.** Runs pending DB migrations, syncs frontend to S3/CloudFront, and rolls out backend on ECS Fargate. |

> [!TIP]
> - **Code / Migrations only**: Skip Phase 1 &rarr; Merge to `main` (Phase 2) &rarr; Run `terraform apply` (Phase 3).
> - **Env only (Frontend)**: Run Phase 1 &rarr; Manually dispatch frontend build (Phase 2) &rarr; Run Phase 3.
> - **Env only (Backend)**: Run Phase 1 (Terraform updates Secrets Manager immediately).
> - **Everything combined**: Run Phase 1 &rarr; Phase 2 &rarr; Phase 3.

---

## Database Migrations

Production database migrations target the shared RDS instance (`rds.bayjbnb.ianbunag.dev`) via the `.github/workflows/db-migrate.yml` workflow.

### Triggering Mechanisms

- **Automatic via Terraform (`terraform apply`)**:
  `terraform_data.db_migrations` tracks the SHA256 hash of all migration files under `backend/migrations/*.js`. When any migration file is added or changed, running `terraform apply` automatically dispatches `db-migrate.yml` via the GitHub Actions API with `db:migrate:all`.
- **Manual via GitHub Actions UI**:
  1. Navigate to **GitHub Actions** &rarr; **Database Migrations**.
  2. Click **Run workflow**:
     - Choose command: `db:migrate:all` (default), `db:migrate`, or `db:rollback`.
  3. Click **Run workflow**.

---

## CDN Cache Invalidation

All edge caching for `bayjbnb.ianbunag.dev` is managed by AWS CloudFront. In addition to automatic invalidations triggered by Terraform frontend deployments, developers can manually purge caches:

### Invalidate via AWS Management Console

1. Navigate to **CloudFront** &rarr; **Distributions**.
2. Select **`bayjbnb-prod-frontend-cf`** (`bayjbnb.ianbunag.dev`).
3. Select the **Invalidations** tab &rarr; Click **Create invalidation**.
4. In **Object paths**, enter `/*`.
5. Click **Create invalidation**.
