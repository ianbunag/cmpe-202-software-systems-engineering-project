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

resource "aws_cloudfront_function" "prod_frontend_rewrite" {
  name    = "${local.slug}-prod-frontend-rewrite"
  runtime = "cloudfront-js-2.0"
  comment = "Rewrite /version to /version.json for production frontend"
  publish = true
  code    = <<-EOT
function handler(event) {
    var request = event.request;
    request.uri = '/version.json';
    return request;
}
EOT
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

  ordered_cache_behavior {
    path_pattern           = "/version"
    target_origin_id       = "s3-prod-frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_optimized.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.prod_frontend_rewrite.arn
    }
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

data "http" "latest_frontend_artifact" {
  url = "https://api.github.com/repos/ianbunag/${local.github_repository_name}/actions/artifacts?name=frontend-production-dist&per_page=1"

  request_headers = {
    Accept        = "application/vnd.github+json"
    Authorization = "Bearer ${var.github_token}"
  }
}

locals {
  # Commit SHA from the latest completed successful build in GitHub Actions
  latest_frontend_build_sha = try(
    jsondecode(data.http.latest_frontend_artifact.response_body).artifacts[0].workflow_run.head_sha,
    ""
  )
}

resource "terraform_data" "frontend_deploy" {
  input = local.latest_frontend_build_sha

  triggers_replace = [
    aws_s3_bucket.prod_frontend.id,                # Re-deploys frontend assets to initialize an empty bucket if recreated or replaced
    aws_cloudfront_distribution.prod_frontend.id,  # Re-syncs and invalidates edge cache if the CDN distribution is recreated or replaced
    github_actions_secret.prod_frontend_env.value, # Re-deploys when production environment variables change
    local.latest_frontend_build_sha                # Re-deploys when a new successful frontend build artifact is available from GitHub Actions
  ]

  provisioner "local-exec" {
    working_dir = "${path.module}/.."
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

      TEMP_DIR=$(mktemp -d)

      wait_for_workflow() {
        local WORKFLOW="$1"
        local LABEL="$2"
        local RUN_ID=""
        local ATTEMPT=0
        local MAX_ATTEMPTS=60 # 10 minutes maximum

        echo "Checking if $LABEL ($WORKFLOW) has any active in-flight runs in GitHub Actions..."

        while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
          RESPONSE=$(curl -s \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer $GITHUB_TOKEN" \
            "https://api.github.com/repos/$REPO/actions/workflows/$WORKFLOW/runs?per_page=1")

          STATUS=$(echo "$RESPONSE" | grep -o '"status": *"[^"]*"' | head -n1 | cut -d'"' -f4)
          CONCLUSION=$(echo "$RESPONSE" | grep -o '"conclusion": *"[^"]*"' | head -n1 | cut -d'"' -f4)
          RUN_ID=$(echo "$RESPONSE" | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')

          if [ -z "$STATUS" ]; then
            echo "No prior runs found for $LABEL. Continuing..."
            break
          fi

          if [ "$STATUS" = "in_progress" ] || [ "$STATUS" = "queued" ] || [ "$STATUS" = "waiting" ]; then
            ATTEMPT=$((ATTEMPT + 1))
            echo "$LABEL run $RUN_ID is currently $STATUS in GitHub Actions. Waiting 10s ($ATTEMPT/$MAX_ATTEMPTS)..."
            sleep 10
          elif [ "$STATUS" = "completed" ]; then
            if [ "$CONCLUSION" = "success" ]; then
              echo "$LABEL latest run $RUN_ID is completed and successful."
            else
              echo "Note: Latest $LABEL run $RUN_ID concluded with '$CONCLUSION' (ignored). Will fetch the latest successful artifact."
            fi
            break
          else
            echo "$LABEL status: $STATUS. Continuing..."
            break
          fi
        done

        if [ $ATTEMPT -ge $MAX_ATTEMPTS ]; then
          echo "Error: Timed out after 10 minutes waiting for $LABEL run $RUN_ID to complete. Aborting deployment." >&2
          rm -rf "$TEMP_DIR"
          exit 1
        fi
      }

      wait_for_workflow "build-production-frontend.yml" "Production Frontend Build"
      wait_for_workflow "build-backend.yml" "Backend Container Build"

      FRONTEND_RUN_ID=$(cat "$TEMP_DIR/build-production-frontend.yml.run_id" 2>/dev/null || echo "")
      ARTIFACT_ID=""

      if [ -n "$FRONTEND_RUN_ID" ]; then
        echo "Querying artifacts from completed Frontend build run $FRONTEND_RUN_ID..."
        ARTIFACT_ID=$(curl -s \
          -H "Accept: application/vnd.github+json" \
          -H "Authorization: Bearer $GITHUB_TOKEN" \
          "https://api.github.com/repos/$REPO/actions/runs/$FRONTEND_RUN_ID/artifacts" \
          | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')
      fi

      if [ -z "$ARTIFACT_ID" ]; then
        echo "Querying latest 'frontend-production-dist' artifact..."
        ARTIFACT_ID=$(curl -s \
          -H "Accept: application/vnd.github+json" \
          -H "Authorization: Bearer $GITHUB_TOKEN" \
          "https://api.github.com/repos/$REPO/actions/artifacts?name=frontend-production-dist&per_page=1" \
          | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')
      fi

      if [ -z "$ARTIFACT_ID" ]; then
        echo "Error: No 'frontend-production-dist' artifact found in GitHub Actions." >&2
        rm -rf "$TEMP_DIR"
        exit 1
      fi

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

      # Inspect version.json from the downloaded CI build
      CI_SHA=$(grep -o '"commitSha": *"[^"]*"' "$TEMP_DIR/dist/version.json" 2>/dev/null | head -n1 | cut -d'"' -f4 || echo "")
      CI_BUILD_TIME=$(grep -o '"buildTime": *"[^"]*"' "$TEMP_DIR/dist/version.json" 2>/dev/null | head -n1 | cut -d'"' -f4 || echo "")
      echo "Latest CI build: commit=$${CI_SHA:-unknown}, buildTime=$${CI_BUILD_TIME:-unknown}"

      # Fetch current version.json from S3 (if present)
      S3_VERSION=$(aws s3 cp "s3://$S3_BUCKET/version.json" - 2>/dev/null || echo "")
      S3_SHA=$(echo "$S3_VERSION" | grep -o '"commitSha": *"[^"]*"' 2>/dev/null | head -n1 | cut -d'"' -f4 || echo "")
      S3_BUILD_TIME=$(echo "$S3_VERSION" | grep -o '"buildTime": *"[^"]*"' 2>/dev/null | head -n1 | cut -d'"' -f4 || echo "")
      echo "Current S3 build: commit=$${S3_SHA:-none}, buildTime=$${S3_BUILD_TIME:-none}"

      if [ -n "$CI_SHA" ] && [ "$CI_SHA" = "$S3_SHA" ]; then
        echo "Frontend in S3 is already up-to-date with latest CI build ($CI_SHA). Skipping sync."
        rm -rf "$TEMP_DIR"
        exit 0
      fi

      echo "New frontend build detected (S3: '$${S3_SHA:-none}' -> CI: '$CI_SHA'). Deploying to S3..."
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
