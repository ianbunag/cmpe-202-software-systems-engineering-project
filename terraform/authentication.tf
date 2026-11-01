data "google_project" "current" {}

resource "google_project_service" "firebase" {
  service            = "firebase.googleapis.com"
  disable_on_destroy = false
}

resource "google_firebase_project" "default" {
  depends_on = [google_project_service.firebase]
}

resource "google_project_service" "identity_toolkit" {
  service            = "identitytoolkit.googleapis.com"
  disable_on_destroy = false
}

resource "google_identity_platform_config" "auth" {
  sign_in {
    allow_duplicate_emails = false

    email {
      enabled           = true
      password_required = true
    }

    anonymous {
      enabled = false
    }
  }

  authorized_domains = [
    "localhost",
    local.staging_domain,
    local.prod_domain,
    "${data.google_project.current.project_id}.firebaseapp.com"
  ]

  lifecycle {
    ignore_changes = [
      sign_in[0].phone_number,
    ]
  }

  depends_on = [
    google_project_service.identity_toolkit,
    google_firebase_project.default
  ]
}

data "google_secret_manager_secret_version" "google_client_id" {
  secret = "cmpe-202-google-oauth-client-id"
}

data "google_secret_manager_secret_version" "google_client_secret" {
  secret = "cmpe-202-google-oauth-client-secret"
}

resource "google_identity_platform_default_supported_idp_config" "google" {
  idp_id        = "google.com"
  enabled       = true
  client_id     = data.google_secret_manager_secret_version.google_client_id.secret_data
  client_secret = data.google_secret_manager_secret_version.google_client_secret.secret_data

  depends_on = [google_identity_platform_config.auth]
}

resource "google_firebase_web_app" "web_app" {
  display_name = "${local.slug}-web"

  depends_on = [google_firebase_project.default]
}

data "google_firebase_web_app_config" "web_app_config" {
  web_app_id = google_firebase_web_app.web_app.app_id
}

output "firebase_client_config" {
  description = "Client SDK configuration for the frontend application"
  value = {
    apiKey     = data.google_firebase_web_app_config.web_app_config.api_key
    authDomain = data.google_firebase_web_app_config.web_app_config.auth_domain
    projectId  = data.google_project.current.project_id
    appId      = google_firebase_web_app.web_app.app_id
  }
}
