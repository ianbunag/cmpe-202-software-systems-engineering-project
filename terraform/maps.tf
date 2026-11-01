resource "google_project_service" "apikeys" {
  service            = "apikeys.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "maps_backend" {
  service            = "maps-backend.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "places" {
  service            = "places.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "secretmanager" {
  service            = "secretmanager.googleapis.com"
  disable_on_destroy = false
}

resource "google_apikeys_key" "maps_local" {
  name         = "cmpe202-maps-api-key-local"
  display_name = "Google Maps & Places API Key (Local)"

  restrictions {
    browser_key_restrictions {
      allowed_referrers = [
        "http://localhost:3000/*",
        "http://localhost/*",
        "http://127.0.0.1:3000/*",
        "http://127.0.0.1/*",
      ]
    }

    api_targets {
      service = "maps-backend.googleapis.com"
    }

    api_targets {
      service = "places.googleapis.com"
    }
  }

  depends_on = [
    google_project_service.apikeys,
    google_project_service.maps_backend,
    google_project_service.places,
  ]
}

resource "google_apikeys_key" "maps_prod" {
  name         = "cmpe202-maps-api-key-prod"
  display_name = "Google Maps & Places API Key (Production)"

  restrictions {
    browser_key_restrictions {
      allowed_referrers = [
        "https://${local.prod_domain}/*",
        "https://${local.staging_domain}/*",
      ]
    }

    api_targets {
      service = "maps-backend.googleapis.com"
    }

    api_targets {
      service = "places.googleapis.com"
    }
  }

  depends_on = [
    google_project_service.apikeys,
    google_project_service.maps_backend,
    google_project_service.places,
  ]
}

resource "google_secret_manager_secret" "maps_api_key_prod" {
  secret_id = "cmpe-202-google-maps-api-key"

  replication {
    user_managed {
      replicas {
        location = "us-west1"
      }
    }
  }

  depends_on = [google_project_service.secretmanager]
}

resource "google_secret_manager_secret_version" "maps_api_key_prod" {
  secret      = google_secret_manager_secret.maps_api_key_prod.id
  secret_data = google_apikeys_key.maps_prod.key_string
}

output "google_maps_api_key_local" {
  description = "Google Maps & Places API key for local development"
  value       = google_apikeys_key.maps_local.key_string
  sensitive   = true
}
