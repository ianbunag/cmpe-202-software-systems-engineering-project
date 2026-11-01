# Production Environment

## CDN Cache Invalidation

Cloudflare DNS records for `bayjbnb.ianbunag.dev` operate with `proxied = false` (DNS-only routing). All global edge caching is handled by **AWS CloudFront**.

Developers in the `developers` IAM group have permissions (`cloudfront:CreateInvalidation`) to purge edge caches whenever new frontend assets are released.

### 1. Invalidate via AWS Management Console

1. Navigate to **CloudFront** &rarr; **Distributions**.
2. Select **`bayjbnb-prod-frontend-cf`** (`bayjbnb.ianbunag.dev`).
3. Select the **Invalidations** tab &rarr; Click **Create invalidation**.
4. In **Object paths**, enter:
   ```text
   /*
   ```
5. Click **Create invalidation**. (Processing finishes in ~15–30 seconds).

---

## Database Migrations

Production database migrations are decoupled from git pushes and execute against the shared RDS instance via GitHub Actions.

### Triggering Migrations Manually

1. Navigate to **GitHub Actions** &rarr; **Database Migrations**.
2. Click **Run workflow**:
   - **NPM migration command to execute**: Select one of:
     - `db:migrate:all` (default — runs all pending migrations)
     - `db:migrate` (runs the next single migration)
     - `db:rollback` (rolls back the latest migration batch)
3. Click **Run workflow**.

> [!NOTE]
> The workflow runs in `backend/` using the production database credentials configured in repository secrets (`PROD_DB_ENV`). When new migration files are added under `backend/migrations/`, running `terraform apply` also detects file hash changes and dispatches `db-migrate.yml` automatically.

---

## CI/CD & Deployments

- **Frontend Build**: Triggered on push to `main` via `.github/workflows/build-production-frontend.yml`. Compiles the React SPA and uploads the distribution artifact.
- **Backend Build**: Triggered on push to `main` via `.github/workflows/build-backend.yml`. Packages container images to GitHub Container Registry (`ghcr.io/ianbunag/cmpe-202-backend:latest`).
- **Infrastructure & Sync**: Managed via Terraform in `terraform/`. Frontend deployment syncs artifacts to the S3 bucket with `--delete` flag to prune orphaned assets and triggers cache invalidation.
