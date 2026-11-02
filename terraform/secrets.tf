data "aws_secretsmanager_secret_version" "rds_master_password" {
  secret_id = local.db_secret_arn
}

locals {
  prod_db_env = {
    DB_HOST = aws_db_instance.mysql.address
    DB_PORT = "3306"
    DB_NAME = aws_db_instance.mysql.db_name
    DB_USER = aws_db_instance.mysql.username
    DB_PASS = jsondecode(data.aws_secretsmanager_secret_version.rds_master_password.secret_string)["password"]
  }

  prod_secrets_map = merge(
    local.prod_db_env,
    {
      CORS_ALLOWED_ORIGINS = "https://${local.prod_domain}"
      FIREBASE_PROJECT_ID  = data.google_project.current.project_id
    }
  )
}

resource "aws_secretsmanager_secret" "production_env" {
  name                    = local.prod_env_secret_name
  recovery_window_in_days = 0

  tags = {
    Name        = "${local.slug}-production-env"
    Environment = "production"
  }
}

resource "aws_secretsmanager_secret_version" "production_env" {
  secret_id     = aws_secretsmanager_secret.production_env.id
  secret_string = jsonencode(local.prod_secrets_map)
}
