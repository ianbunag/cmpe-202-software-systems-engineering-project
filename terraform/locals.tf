locals {
  slug           = "bayjbnb"
  domain         = "${local.slug}.${var.root_domain}"
  staging_domain = "staging.${local.domain}"
  db_domain      = "rds.${local.domain}"
  db_secret_arn  = aws_db_instance.mysql.master_user_secret[0].secret_arn
  git_repository = "https://github.com/ianbunag/cmpe-202-software-systems-engineering-project"
}
