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

resource "terraform_data" "frontend_deploy" {
  triggers_replace = [
    # Re-deploys frontend assets to initialize an empty bucket if recreated or replaced
    aws_s3_bucket.prod_frontend.id,
    # Re-syncs and invalidates edge cache if the CDN distribution is recreated or replaced
    aws_cloudfront_distribution.prod_frontend.id,
    # Re-deploys when production environment variables change
    github_actions_secret.prod_frontend_env.value,
    # Re-deploys when any source code changes
    sha256(join("", [
      for f in fileset("${path.module}/../frontend/src", "**") : filesha256("${path.module}/../frontend/src/${f}")
    ])),
    sha256(join("", [
      for f in fileset("${path.module}/../frontend/public", "**") : filesha256("${path.module}/../frontend/public/${f}")
    ])),
    filesha256("${path.module}/../frontend/package.json"),
    filesha256("${path.module}/../frontend/index.html"),
    filesha256("${path.module}/../frontend/vite.config.js"),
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

      CURRENT_BRANCH=$(git branch --show-current 2>/dev/null || git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
      if [ "$CURRENT_BRANCH" != "main" ] && [ "$CURRENT_BRANCH" != "HEAD" ]; then
        echo "Error: Production deployment requires active branch to be 'main' (currently on '$CURRENT_BRANCH')." >&2
        echo "Please switch to or merge your changes into 'main' before deploying to production." >&2
        exit 1
      fi

      CURRENT_SHA=$(git rev-parse HEAD 2>/dev/null || echo "")
      if [ -z "$CURRENT_SHA" ]; then
        echo "Error: Unable to determine git HEAD commit SHA. Aborting deployment." >&2
        exit 1
      fi

      TEMP_DIR=$(mktemp -d)

      wait_for_workflow() {
        local WORKFLOW="$1"
        local LABEL="$2"
        local SHA="$3"
        local RUN_ID=""
        local ATTEMPT=0

        echo "Checking status of $LABEL ($WORKFLOW) for commit $SHA..."

        # Wait up to 60s for GitHub Actions to register the run for this exact commit
        while [ -z "$RUN_ID" ] && [ $ATTEMPT -lt 12 ]; do
          RESPONSE=$(curl -s \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer $GITHUB_TOKEN" \
            "https://api.github.com/repos/$REPO/actions/workflows/$WORKFLOW/runs?head_sha=$SHA&per_page=1")

          RUN_ID=$(echo "$RESPONSE" | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')
          if [ -n "$RUN_ID" ]; then
            break
          fi
          echo "Waiting for GitHub Actions to register $LABEL run for commit $SHA... ($((ATTEMPT+1))/12)"
          sleep 5
          ATTEMPT=$((ATTEMPT+1))
        done

        if [ -z "$RUN_ID" ]; then
          echo "Error: No $LABEL workflow run found in GitHub Actions for commit $SHA after 60s. Aborting deployment." >&2
          rm -rf "$TEMP_DIR"
          exit 1
        fi

        echo "Tracking $LABEL run ID $RUN_ID..."
        while true; do
          RUN_INFO=$(curl -s \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer $GITHUB_TOKEN" \
            "https://api.github.com/repos/$REPO/actions/runs/$RUN_ID")

          STATUS=$(echo "$RUN_INFO" | grep -o '"status": *"[^"]*"' | head -n1 | cut -d'"' -f4)
          CONCLUSION=$(echo "$RUN_INFO" | grep -o '"conclusion": *"[^"]*"' | head -n1 | cut -d'"' -f4)

          if [ "$STATUS" = "completed" ]; then
            if [ "$CONCLUSION" = "success" ]; then
              echo "$LABEL run $RUN_ID completed successfully."
              echo "$RUN_ID" > "$TEMP_DIR/$WORKFLOW.run_id"
              break
            else
              echo "Error: $LABEL run $RUN_ID finished with conclusion '$CONCLUSION'. Aborting deployment." >&2
              rm -rf "$TEMP_DIR"
              exit 1
            fi
          elif [ "$STATUS" = "in_progress" ] || [ "$STATUS" = "queued" ] || [ "$STATUS" = "waiting" ]; then
            echo "$LABEL run $RUN_ID is currently $STATUS. Waiting 10s for completion..."
            sleep 10
          else
            echo "Error: Unexpected $LABEL run $RUN_ID status: '$STATUS'. Aborting deployment." >&2
            rm -rf "$TEMP_DIR"
            exit 1
          fi
        done
      }

      wait_for_workflow "build-production-frontend.yml" "Production Frontend Build" "$CURRENT_SHA"
      wait_for_workflow "build-backend.yml" "Backend Container Build" "$CURRENT_SHA"

      FRONTEND_RUN_ID=$(cat "$TEMP_DIR/build-production-frontend.yml.run_id" 2>/dev/null || echo "")
      if [ -z "$FRONTEND_RUN_ID" ]; then
        echo "Error: Could not determine completed Frontend run ID for commit $CURRENT_SHA. Aborting deployment." >&2
        rm -rf "$TEMP_DIR"
        exit 1
      fi

      echo "Querying artifacts from completed Frontend build run $FRONTEND_RUN_ID..."
      ARTIFACT_ID=$(curl -s \
        -H "Accept: application/vnd.github+json" \
        -H "Authorization: Bearer $GITHUB_TOKEN" \
        "https://api.github.com/repos/$REPO/actions/runs/$FRONTEND_RUN_ID/artifacts" \
        | grep -o '"id": *[0-9]*' | head -n1 | tr -dc '0-9')

      if [ -z "$ARTIFACT_ID" ]; then
        echo "Error: No 'frontend-production-dist' artifact found for run $FRONTEND_RUN_ID (commit $CURRENT_SHA). Aborting deployment." >&2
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
