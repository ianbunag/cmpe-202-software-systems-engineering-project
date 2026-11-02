data "http" "ghcr_token" {
  url = "https://ghcr.io/token?service=ghcr.io&scope=repository:ianbunag/cmpe-202-backend:pull"

  lifecycle {
    postcondition {
      condition     = !local.enable_production || self.status_code == 200
      error_message = "Failed to acquire anonymous pull token from ghcr.io (HTTP ${self.status_code})."
    }
  }
}

data "http" "ghcr_manifest" {
  url = "https://ghcr.io/v2/ianbunag/cmpe-202-backend/manifests/latest"

  request_headers = {
    Authorization = "Bearer ${try(jsondecode(data.http.ghcr_token.response_body).token, "")}"
    Accept        = "application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.v2+json,application/vnd.oci.image.manifest.v1+json"
  }

  lifecycle {
    postcondition {
      condition     = !local.enable_production || self.status_code == 200
      error_message = "Failed to fetch image manifest from ghcr.io for cmpe-202-backend:latest (HTTP ${self.status_code})."
    }
  }
}

locals {
  ghcr_backend_digest = local.enable_production ? regex(
    "^sha256:[a-f0-9]{64}$",
    jsondecode(data.http.ghcr_manifest.response_body).manifests[0].digest
  ) : ""
  backend_image = local.enable_production ? "ghcr.io/ianbunag/cmpe-202-backend@${local.ghcr_backend_digest}" : ""
}
