resource "google_project_service" "firebase" {
  service = "firebase.googleapis.com"
}

resource "google_firebase_project" "default" {
  depends_on   = [google_project_service.firebase]
}
