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

---

## 2. Google Maps Platform Free-Tier Hard Cap Quotas

Google Maps Platform grants a $200 recurring credit each month (~$6.60/day). To guarantee the project never incurs charges—both for currently implemented features and any future capabilities—set the following hard quota caps in **[Google Maps Platform > Quotas](https://console.cloud.google.com/google/maps-apis/quotas)**:

| API | Metric Name | App Status | Recommended Daily Cap | Recommended Per-Minute Cap | Description / Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Maps JavaScript API** | `Map loads` | **✅ In Use** | **500 / day** | 60 / min | Core Maps JS script & interactive map rendering |
| **Maps JavaScript API** | `3D Map loads` | ⚪ Unused | **200 / day** | 30 / min | Photorealistic 3D map views |
| **Maps JavaScript API** | `Maps Grounding Widget` | ⚪ Unused | **200 / day** | 30 / min | Embedded Maps grounding widgets |
| **Places API (New)** | `AutocompletePlacesRequest` | **✅ In Use** | **1,000 / day** | 60 / min | Address input autocomplete suggestions |
| **Places API (New)** | `GetPlaceRequest` | **✅ In Use** | **300 / day** | 60 / min | Place details, coordinates, and address components |
| **Places API (New)** | `GetPhotoMediaRequest` | ⚪ Unused | **200 / day** | 30 / min | Google Place photo downloads |
| **Places API (New)** | `LookupMediaRequest` | ⚪ Unused | **200 / day** | 30 / min | Place photo metadata lookup |
| **Places API (New)** | `SearchNearbyRequest` | ⚪ Unused | **100 / day** | 30 / min | Nearby places search |
| **Places API (New)** | `SearchTextRequest` | ⚪ Unused | **100 / day** | 30 / min | Text query places search |
| **Places API (New)** | `SearchMediaRequest` | ⚪ Unused | **100 / day** | 30 / min | Place media search |
| **Places API (New)** | `LookupReviewPostsRequest` | ⚪ Unused | **100 / day** | 30 / min | Place reviews and ratings |
| **Places API (New)** | `SearchReviewPostsRequest` | ⚪ Unused | **100 / day** | 30 / min | Place reviews and user posts search |
| **Places API (New)** | `LookupUserContentSummaryRequest` | ⚪ Unused | **100 / day** | 30 / min | Place user content summary |

> **Per-User Limits**: You do not need to configure the `* per minute per user` quotas; the global daily and per-minute ceilings above provide 100% of the cost and rate protection.
>
> **Safety Guarantee**: When a daily cap is reached, Google immediately returns a quota limit error rather than billing the account, ensuring 100% adherence to the free tier.

---

## 3. GitHub Provider Token (Least-Privilege Fine-Grained PAT)

The Terraform configuration manages GitHub Actions Secrets (`STAGING_SSH_KEY`, `STAGING_HOST`, `STAGING_FRONTEND_ENV`) and the repository deploy key (`github_repository_deploy_key.staging`).

To adhere to the principle of least privilege, generate a scoped **Fine-Grained Personal Access Token** restricted solely to this repository and the exact required permissions:

### Step 1: Create the Fine-Grained Token
1. Go to GitHub **Settings** &rarr; **Developer Settings** &rarr; **Personal access tokens** &rarr; **[Fine-grained tokens](https://github.com/settings/tokens?type=beta)**.
2. Click **Generate new token**.
3. Configure Token Details:
   - **Token name**: `terraform-cmpe-202`
   - **Expiration**: Select your preferred duration (e.g., 90 days).
   - **Resource owner**: `ianbunag`
4. Under **Repository access**:
   - Select **Only select repositories**.
   - Choose: `cmpe-202-software-systems-engineering-project`.

### Step 2: Grant Minimal Permissions
Under **Repository permissions**, configure only:

| Permission | Access Level | Purpose |
| :--- | :--- | :--- |
| **Secrets** | **Read and write** | Required to manage `github_actions_secret` (`STAGING_SSH_KEY`, `STAGING_HOST`, `STAGING_FRONTEND_ENV`) |
| **Administration** | **Read and write** | Required to manage `github_repository_deploy_key` (`Staging EC2 Git Pull Key`) |
| **Actions** | **Read and write** | Required to trigger `deploy-staging.yml` workflow dispatch when environment variables change |
| **Metadata** | *Read-only* | Automatically included by GitHub for all tokens |

*Leave all other repository and account permissions set to **No access**.*

5. Click **Generate token** and copy the generated token (`github_pat_...`).

---

## 4. GitHub Container Registry (GHCR) Public Visibility (One-Time Setup)

Both Staging (EC2 Docker Compose) and Production (AWS ECS Fargate via OCI manifest lookups) pull container images anonymously without requiring registry credentials. Set package visibility to **Public**:

1. **[Backend Package Settings](https://github.com/users/ianbunag/packages/container/package/cmpe-202-backend/settings)** &rarr; **Danger Zone** &rarr; **Change package visibility** &rarr; select **Public**.
2. **[Frontend Package Settings](https://github.com/users/ianbunag/packages/container/package/cmpe-202-frontend/settings)** &rarr; **Danger Zone** &rarr; **Change package visibility** &rarr; select **Public**.

