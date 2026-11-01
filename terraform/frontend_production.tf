# Production Frontend Hosting Infrastructure
# Provisions private AWS S3 bucket with Origin Access Control (OAC),
# CloudFront global CDN distribution, ACM SSL certificate, and Cloudflare DNS routing.

data "aws_caller_identity" "current" {}

resource "aws_s3_bucket" "prod_frontend" {
  bucket        = "${local.slug}-prod-frontend-${data.aws_caller_identity.current.account_id}"
  force_destroy = true

  tags = {
    Name        = "${local.slug}-prod-frontend"
    Environment = "production"
  }
}

resource "aws_s3_bucket_public_access_block" "prod_frontend" {
  bucket                  = aws_s3_bucket.prod_frontend.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "prod_frontend" {
  name                              = "${local.slug}-prod-frontend-oac"
  description                       = "OAC for production frontend S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_acm_certificate" "prod_frontend" {
  provider          = aws.us_east_1
  domain_name       = local.prod_domain
  validation_method = "DNS"

  tags = {
    Name        = "${local.slug}-prod-frontend-cert"
    Environment = "production"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "prod_frontend_acm_validation" {
  for_each = {
    for dvo in aws_acm_certificate.prod_frontend.domain_validation_options : dvo.domain_name => {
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

resource "aws_acm_certificate_validation" "prod_frontend" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.prod_frontend.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.prod_frontend_acm_validation : record.name]
}

resource "aws_cloudfront_distribution" "prod_frontend" {
  enabled             = true
  is_ipv6_enabled     = true
  aliases             = [local.prod_domain]
  default_root_object = "index.html"

  origin {
    domain_name              = aws_s3_bucket.prod_frontend.bucket_regional_domain_name
    origin_id                = "s3-prod-frontend"
    origin_access_control_id = aws_cloudfront_origin_access_control.prod_frontend.id
  }

  default_cache_behavior {
    target_origin_id       = "s3-prod-frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_optimized.id
  }

  # SPA Routing: Fall back to index.html with HTTP 200 for client-side React routes
  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  custom_error_response {
    error_code            = 404
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.prod_frontend.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  tags = {
    Name        = "${local.slug}-prod-frontend-cf"
    Environment = "production"
  }
}

data "aws_iam_policy_document" "prod_frontend_s3_policy" {
  statement {
    sid       = "AllowCloudFrontServicePrincipalReadOnly"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.prod_frontend.arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.prod_frontend.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "prod_frontend" {
  bucket = aws_s3_bucket.prod_frontend.id
  policy = data.aws_iam_policy_document.prod_frontend_s3_policy.json
}

resource "cloudflare_dns_record" "prod_frontend" {
  zone_id = var.cloudflare_zone_id
  name    = local.prod_domain
  type    = "CNAME"
  content = aws_cloudfront_distribution.prod_frontend.domain_name
  ttl     = 1
  proxied = false
  comment = local.git_repository
}

resource "github_actions_secret" "prod_frontend_env" {
  repository  = local.github_repository_name
  secret_name = "PROD_FRONTEND_ENV"
  value       = <<-EOT
VITE_API_BASE_URL=https://${local.prod_backend_domain}
VITE_APP_NAME=BAYJbnb
VITE_COMPANY_NAME=BAYJ, Inc.
VITE_CONTACT_EMAIL=contact.${local.prod_domain}
VITE_PRIVACY_EMAIL=privacy.${local.prod_domain}
VITE_GOOGLE_MAPS_API_KEY=${google_apikeys_key.maps_prod.key_string}
EOT
}

resource "terraform_data" "frontend_deploy" {
  triggers_replace = [
    aws_s3_bucket.prod_frontend.id,
    aws_cloudfront_distribution.prod_frontend.id
  ]

  provisioner "local-exec" {
    environment = {
      GITHUB_TOKEN    = var.github_token
      S3_BUCKET       = aws_s3_bucket.prod_frontend.id
      DISTRIBUTION_ID = aws_cloudfront_distribution.prod_frontend.id
      REPO            = "ianbunag/${local.github_repository_name}"
    }
    command = <<-EOT
      if [ -z "$GITHUB_TOKEN" ]; then
        echo "Error: GITHUB_TOKEN is required to query workflows and download artifacts from GitHub Actions." >&2
        exit 1
      fi

      wait_for_workflow() {
        local WORKFLOW="$1"
        local LABEL="$2"

        echo "Checking status of $LABEL ($WORKFLOW)..."
        while true; do
          RESPONSE=$(curl -s \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer $GITHUB_TOKEN" \
            "https://api.github.com/repos/$REPO/actions/workflows/$WORKFLOW/runs?per_page=1")

          STATUS=$(echo "$RESPONSE" | grep -o '"status": *"[^"]*"' | head -n1 | cut -d'"' -f4)
          CONCLUSION=$(echo "$RESPONSE" | grep -o '"conclusion": *"[^"]*"' | head -n1 | cut -d'"' -f4)

          if [ -z "$STATUS" ]; then
            echo "No prior runs found for $LABEL. Continuing..."
            break
          fi

          if [ "$STATUS" = "completed" ]; then
            if [ "$CONCLUSION" = "success" ]; then
              echo "$LABEL completed successfully."
              break
            else
              echo "Error: $LABEL finished with conclusion '$CONCLUSION'. Aborting deployment." >&2
              exit 1
            fi
          elif [ "$STATUS" = "in_progress" ] || [ "$STATUS" = "queued" ] || [ "$STATUS" = "waiting" ]; then
            echo "$LABEL is currently $STATUS in GitHub Actions. Waiting 10s for completion..."
            sleep 10
          else
            echo "$LABEL status: $STATUS. Continuing..."
            break
          fi
        done
      }

      wait_for_workflow "build-production-frontend.yml" "Production Frontend Build"
      wait_for_workflow "build-backend.yml" "Backend Container Build"

      echo "Querying GitHub Actions for the latest 'frontend-production-dist' artifact..."
      ARTIFACT_ID=$(curl -s \
        -H "Accept: application/vnd.github+json" \
        -H "Authorization: Bearer $GITHUB_TOKEN" \
        "https://api.github.com/repos/$REPO/actions/artifacts?name=frontend-production-dist&per_page=1" \
        | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')

      if [ -z "$ARTIFACT_ID" ]; then
        echo "Error: No 'frontend-production-dist' artifact found in GitHub Actions." >&2
        echo "Please merge to 'main' or manually run the 'Build Production Frontend' workflow in GitHub Actions first." >&2
        exit 1
      fi

      TEMP_DIR=$(mktemp -d)
      echo "Downloading artifact ID $ARTIFACT_ID from GitHub Actions..."
      HTTP_STATUS=$(curl -s -L -w "%%{http_code}" \
        -H "Accept: application/vnd.github+json" \
        -H "Authorization: Bearer $GITHUB_TOKEN" \
        "https://api.github.com/repos/$REPO/actions/artifacts/$ARTIFACT_ID/zip" \
        -o "$TEMP_DIR/dist.zip")

      if [ "$HTTP_STATUS" != "200" ]; then
        echo "Error: Failed to download artifact (HTTP $HTTP_STATUS)." >&2
        rm -rf "$TEMP_DIR"
        exit 1
      fi

      echo "Extracting frontend production bundle..."
      unzip -q "$TEMP_DIR/dist.zip" -d "$TEMP_DIR/dist"

      echo "Syncing assets to S3 bucket (s3://$S3_BUCKET) and pruning old assets..."
      aws s3 sync "$TEMP_DIR/dist" "s3://$S3_BUCKET" --delete

      echo "Creating CloudFront cache invalidation for distribution $DISTRIBUTION_ID..."
      aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*"

      rm -rf "$TEMP_DIR"
      echo "Production frontend successfully deployed from CI artifact to S3 and CloudFront invalidated!"
    EOT
  }

  depends_on = [
    aws_s3_bucket_policy.prod_frontend,
    aws_cloudfront_distribution.prod_frontend,
    github_actions_secret.prod_frontend_env
  ]
}
