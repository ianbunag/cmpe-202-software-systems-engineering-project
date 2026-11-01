# Automated Database Migration Infrastructure

resource "github_actions_secret" "prod_db_env" {
  repository  = local.github_repository_name
  secret_name = "PROD_DB_ENV"
  value       = join("\n", [for k, v in local.prod_db_env : "${k}=${v}"])
}

resource "terraform_data" "db_migrations" {
  triggers_replace = [
    sha256(join("", [
      for f in fileset("${path.module}/../backend/migrations", "*.js") : filesha256("${path.module}/../backend/migrations/${f}")
    ]))
  ]

  provisioner "local-exec" {
    environment = {
      GITHUB_TOKEN = var.github_token
    }
    command = <<-EOT
      if [ -z "$GITHUB_TOKEN" ]; then
        echo "Error: GITHUB_TOKEN is required to dispatch the database migration workflow." >&2
        exit 1
      fi

      echo "Triggering GitHub Actions workflow 'db-migrate.yml' with 'db:migrate:all'..."
      BODY_FILE=$(mktemp)
      HTTP_STATUS=$(curl -s -w "%%{http_code}" -o "$BODY_FILE" -X POST \
        -H "Accept: application/vnd.github+json" \
        -H "Authorization: Bearer $GITHUB_TOKEN" \
        "https://api.github.com/repos/ianbunag/${local.github_repository_name}/actions/workflows/db-migrate.yml/dispatches" \
        -d '{"ref":"main","inputs":{"command":"db:migrate:all"}}')

      if [ "$HTTP_STATUS" != "204" ]; then
        echo "Error: Failed to trigger GitHub Actions migration workflow (HTTP $HTTP_STATUS)." >&2
        cat "$BODY_FILE" >&2
        rm -f "$BODY_FILE"
        exit 1
      fi

      rm -f "$BODY_FILE"
      echo "Successfully dispatched 'db-migrate.yml' workflow."
    EOT
  }

  depends_on = [
    github_actions_secret.prod_db_env
  ]
}
