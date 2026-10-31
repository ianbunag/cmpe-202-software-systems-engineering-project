locals {
  slug                         = "bayjbnb"
  domain                       = "${local.slug}.${var.root_domain}"
  staging_domain               = "staging.${local.domain}"
  staging_backend_domain       = "staging-api.${local.domain}"
  staging_env_secret_name      = "${local.slug}/staging/env"
  staging_deployer_secret_name = "${local.slug}/staging/deployer_key"
  db_domain                    = "rds.${local.domain}"
  db_secret_arn                = aws_db_instance.mysql.master_user_secret[0].secret_arn
  github_repository_name       = "cmpe-202-software-systems-engineering-project"
  git_repository               = "git@github.com:ianbunag/${local.github_repository_name}.git"
}
