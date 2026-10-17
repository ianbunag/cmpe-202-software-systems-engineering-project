# Infrastructure Setup & Requirements

This document outlines the manual setup steps, prerequisites, and external configuration requirements needed for the project's cloud infrastructure before or alongside Terraform provisioning.

---

## 1. Authentication (GCP & Firebase)

### Step 1: Create Google OAuth Client ID and Secret

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and select your project.
2. Navigate to **APIs & Services > Credentials**.

#### A. Configure the OAuth Consent Screen (If not already set up)
1. Click **OAuth consent screen** in the left sidebar.
2. Select **External** user type.
3. Fill in the required App Information & Branding fields:
   * **App name**: `BAYJbnb`
   * **User support email**: Use a Google Group for user support email.
   * **App logo**: Upload [`docs/backup/logo-google-auth.png`](docs/backup/logo-google-auth.png).
   * **Application home page**: `https://bayjbnb.<root_domain>`
   * **Application privacy policy link**: `https://bayjbnb.<root_domain>/privacy`
   * **Application terms of service link**: `https://bayjbnb.<root_domain>/terms`
4. Click **Save and Continue**.

#### B. Create OAuth 2.0 Web Client Credentials
1. Back on the **Credentials** page, click **+ CREATE CREDENTIALS** > **OAuth client ID**.
2. **Application type**: Select **Web application**.
3. **Authorized JavaScript origins**:
   * `http://localhost`
   * `https://bayjbnb.<root_domain>`
4. **Authorized redirect URIs**:
   * `https://<your-gcp-project-id>.firebaseapp.com/__/auth/handler`
5. Click **Create**.
6. Copy the generated **Client ID** and **Client Secret**.

---

### Step 2: Add Credentials to GCP Secret Manager

Store the credentials in GCP Secret Manager so Terraform can retrieve them during deployment without exposing them in plaintext.

The Terraform configuration requires these exact secret names:
* `cmpe-202-google-oauth-client-id`
* `cmpe-202-google-oauth-client-secret`

---

### Step 3: Export Firebase Client Config for Frontend

The Terraform configuration in [`terraform/authentication.tf`](./terraform/authentication.tf) defines an output named `firebase_client_config`.

When applied, synchronize this output with [`frontend/src/firebase-config.json`](frontend/src/firebase-config.json)
