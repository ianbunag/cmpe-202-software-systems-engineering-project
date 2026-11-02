# CloudFront requires ACM resources to be located in us-east-1.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

data "aws_region" "current" {}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

data "aws_ami" "ubuntu_staging" {
  owners      = ["099720109477"] # Canonical
  most_recent = true

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-stonking-26.10-amd64-server-20261022"]
  }
}

data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer" {
  name = "Managed-AllViewer"
}

resource "tls_private_key" "ci_to_ec2" {
  algorithm = "ED25519"
}

resource "tls_private_key" "ec2_to_github" {
  algorithm = "ED25519"
}

resource "github_actions_secret" "staging_ssh_key" {
  repository  = local.github_repository_name
  secret_name = "STAGING_SSH_KEY"
  value       = tls_private_key.ci_to_ec2.private_key_openssh
}

resource "github_repository_deploy_key" "staging" {
  title      = "Staging EC2 Git Pull Key"
  repository = local.github_repository_name
  key        = tls_private_key.ec2_to_github.public_key_openssh
  read_only  = true
}

resource "github_actions_secret" "staging_host" {
  repository  = local.github_repository_name
  secret_name = "STAGING_HOST"
  value       = aws_instance.staging.public_ip
}

resource "github_actions_secret" "staging_frontend_env" {
  repository  = local.github_repository_name
  secret_name = "STAGING_FRONTEND_ENV"
  value       = <<-EOT
VITE_API_BASE_URL=https://${local.staging_backend_domain}
VITE_APP_NAME=BAYJbnb
VITE_COMPANY_NAME=BAYJ, Inc.
VITE_CONTACT_EMAIL=contact.bayjbnb@ianbunag.dev
VITE_PRIVACY_EMAIL=privacy.bayjbnb@ianbunag.dev
VITE_GOOGLE_MAPS_API_KEY=${google_apikeys_key.maps_prod.key_string}
EOT
}

resource "random_password" "staging_db_root_password" {
  length  = 24
  special = false
}

resource "aws_secretsmanager_secret" "staging_env" {
  name                    = local.staging_env_secret_name
  recovery_window_in_days = 0

  tags = {
    Environment = "staging"
  }
}

resource "aws_secretsmanager_secret_version" "staging_env" {
  secret_id     = aws_secretsmanager_secret.staging_env.id
  secret_string = <<-EOT
DB_HOST=mysql
DB_PORT=3306
DB_NAME=cmpe202
DB_USER=root
DB_PASS=${random_password.staging_db_root_password.result}
CORS_ALLOWED_ORIGINS=https://${local.staging_domain}
FIREBASE_PROJECT_ID=${data.google_project.current.project_id}
EOT
}

resource "aws_secretsmanager_secret" "staging_deployer_key" {
  name                    = local.staging_deployer_secret_name
  recovery_window_in_days = 0

  tags = {
    Environment = "staging"
  }
}

resource "aws_secretsmanager_secret_version" "staging_deployer_key" {
  secret_id     = aws_secretsmanager_secret.staging_deployer_key.id
  secret_string = tls_private_key.ec2_to_github.private_key_openssh
}

resource "aws_security_group" "staging" {
  name        = "${local.slug}-staging-sg"
  description = "Security group for Staging EC2 instance"

  ingress {
    description     = "HTTP for frontend (3000) and backend (3001) from CloudFront managed prefix list only"
    from_port       = 3000
    to_port         = 3001
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront.id]
  }

  ingress {
    description = "SSH for deployer key and EC2 Instance Connect"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${local.slug}-staging-sg"
    Environment = "staging"
  }
}

resource "aws_instance" "staging" {
  ami                  = data.aws_ami.ubuntu_staging.id
  instance_type        = "t3.micro"
  iam_instance_profile = aws_iam_instance_profile.staging_ec2.name

  vpc_security_group_ids = [aws_security_group.staging.id]

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required" # Enforce IMDSv2 session tokens
    http_put_response_hop_limit = 1          # Prevents Docker bridge network containers from reaching IMDS
    instance_metadata_tags      = "disabled"
  }

  root_block_device {
    volume_size           = 20
    volume_type           = "gp3"
    delete_on_termination = true
    encrypted             = true
  }

  user_data = templatefile("${path.module}/scripts/startup.sh", {
    CI_RUNNER_PUBLIC_KEY     = tls_private_key.ci_to_ec2.public_key_openssh
    DEPLOYER_KEY_SECRET_NAME = aws_secretsmanager_secret.staging_deployer_key.name
    AWS_REGION               = data.aws_region.current.region
    GIT_REPOSITORY           = local.git_repository
  })

  depends_on = [
    aws_secretsmanager_secret_version.staging_deployer_key
  ]

  tags = {
    Name        = "${local.slug}-staging"
    Environment = "staging"
  }
}

resource "aws_acm_certificate" "staging_frontend" {
  provider          = aws.us_east_1
  domain_name       = local.staging_domain
  validation_method = "DNS"

  tags = {
    Environment = "staging"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "staging_frontend_acm_validation" {
  for_each = {
    for dvo in aws_acm_certificate.staging_frontend.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(each.value.name, ".")
  type    = each.value.type
  content = trimsuffix(each.value.record, ".")
  ttl     = 60
  proxied = false
  comment = local.git_repository
}

resource "aws_acm_certificate_validation" "staging_frontend" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.staging_frontend.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.staging_frontend_acm_validation : record.name]
}

resource "aws_acm_certificate" "staging_backend" {
  provider          = aws.us_east_1
  domain_name       = local.staging_backend_domain
  validation_method = "DNS"

  tags = {
    Environment = "staging"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "staging_backend_acm_validation" {
  for_each = {
    for dvo in aws_acm_certificate.staging_backend.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(each.value.name, ".")
  type    = each.value.type
  content = trimsuffix(each.value.record, ".")
  ttl     = 60
  proxied = false
  comment = local.git_repository
}

resource "aws_acm_certificate_validation" "staging_backend" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.staging_backend.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.staging_backend_acm_validation : record.name]
}

resource "aws_cloudfront_distribution" "staging_frontend" {
  enabled         = true
  is_ipv6_enabled = true
  aliases         = [local.staging_domain]

  origin {
    domain_name = aws_instance.staging.public_dns
    origin_id   = "ec2-staging-frontend"

    custom_origin_config {
      http_port              = 3000
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id       = "ec2-staging-frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_optimized.id
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.staging_frontend.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  tags = {
    Name        = "${local.slug}-staging-frontend-cf"
    Environment = "staging"
  }
}

resource "aws_cloudfront_distribution" "staging_backend" {
  enabled         = true
  is_ipv6_enabled = true
  aliases         = [local.staging_backend_domain]

  origin {
    domain_name = aws_instance.staging.public_dns
    origin_id   = "ec2-staging-backend"

    custom_origin_config {
      http_port              = 3001
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id         = "ec2-staging-backend"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.staging_backend.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  tags = {
    Name        = "${local.slug}-staging-backend-cf"
    Environment = "staging"
  }
}

resource "cloudflare_dns_record" "staging_frontend" {
  zone_id = var.cloudflare_zone_id
  name    = local.staging_domain
  type    = "CNAME"
  content = aws_cloudfront_distribution.staging_frontend.domain_name
  ttl     = 1
  proxied = false
  comment = local.git_repository
}

resource "cloudflare_dns_record" "staging_backend" {
  zone_id = var.cloudflare_zone_id
  name    = local.staging_backend_domain
  type    = "CNAME"
  content = aws_cloudfront_distribution.staging_backend.domain_name
  ttl     = 1
  proxied = false
  comment = local.git_repository
}

resource "terraform_data" "trigger_staging_deploy" {
  input = sha256(join("", [
    aws_secretsmanager_secret_version.staging_env.secret_string,
    github_actions_secret.staging_frontend_env.value
  ]))

  triggers_replace = [
    sha256(aws_secretsmanager_secret_version.staging_env.secret_string),
    sha256(github_actions_secret.staging_frontend_env.value)
  ]

  provisioner "local-exec" {
    environment = {
      TOKEN = var.github_token != null ? var.github_token : ""
    }
    command = <<-EOT
      AUTH_TOKEN="$${TOKEN:-$${GITHUB_TOKEN:-}}"
      if [ -n "$AUTH_TOKEN" ]; then
        echo "Triggering Deploy Staging GitHub Actions workflow via API..."
        curl -fsSL -X POST \
          -H "Accept: application/vnd.github+json" \
          -H "Authorization: Bearer $AUTH_TOKEN" \
          -H "X-GitHub-Api-Version: 2026-03-10" \
          https://api.github.com/repos/ianbunag/${local.github_repository_name}/actions/workflows/deploy-staging.yml/dispatches \
          -d '{"ref":"main"}' || true
      else
        echo "Notice: GITHUB_TOKEN not configured; skipping automatic workflow dispatch."
      fi
    EOT
  }

  depends_on = [
    aws_instance.staging,
    aws_secretsmanager_secret_version.staging_env,
    #  Necessary for triggered action to run.
    github_actions_secret.staging_ssh_key,
    github_actions_secret.staging_host,
    github_actions_secret.staging_frontend_env
  ]
}

output "staging_frontend_url" {
  description = "Public URL for Staging Frontend application"
  value       = "https://${local.staging_domain}"
}

output "staging_backend_url" {
  description = "Public URL for Staging Backend API"
  value       = "https://${local.staging_backend_domain}"
}

output "staging_deployer_private_key" {
  description = "ED25519 private key for Staging CI/CD deployment"
  value       = tls_private_key.ci_to_ec2.private_key_openssh
  sensitive   = true
}
