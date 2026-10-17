# UI Wireframes & Features

This document tracks UI wireframes and key features for each screen.

---

## Landing Page

![Landing Page](wireframes/landing-page.png)

### Key Features

- **Navigation Bar**: Brand logo, role-based navigation (Customer, Host, Admin), and Sign In / Logout button.
- **Hero Section**: Headline copy, showcase imagery, and a dynamic CTA button that adapts to the active user role (`Explore Rentals`, `Go to Dashboard`, or `Sign In`).
- **Feature Highlights**:
  - **Guests**: Search rentals (up to 14 days) by dates and location, Google Maps integration, reviews, and booking.
  - **Hosts**: Listing management, photo uploads, booking availability rules, and 30/60/90-day analytics by zip code.
  - **Platform Standards**: Admin review and approval for new rentals, listing moderation, and role-based security.
- **Footer**: Links to Company Details, Terms of Service, and Privacy Policy.

---

## Sign In Page

<!-- @TODO: Add visual wireframe diagram/image -->

### Key Features

- **Google SSO**: One-click authentication with Google OAuth via Firebase Authentication.
- **Email & Password Authentication**: Standard email and password form supporting both sign-in and direct registration toggle.
- **Role-Based Redirection**:
  - Existing registered users are routed immediately to their role-specific dashboard (`/rentals` for Customers, `/host` for Hosts, `/admin` for Admins).
  - First-time Google SSO users lacking a registered profile (`role === 'unregistered'`) are seamlessly directed to the Unified Registration screen.
- **Bearer Token Authentication**: Transmits fresh Firebase ID tokens via standard `Authorization: Bearer <token>` headers to the backend (`/auth/session`), eliminating cookie dependencies and cross-origin synchronization issues.
- **Form Validation & Error Feedback**: Inline visual alerts for invalid credentials, unregistered emails, or network errors.

---

## Unified Registration Page

<!-- @TODO: Add visual wireframe diagram/image -->

### Key Features

- **SSO Profile Onboarding**: Automatically activates for newly authenticated Google SSO users to complete profile setup.
- **Name Confirmation**: Pre-fills the user's name from the SSO identity provider with inline editing support.
- **Role Selection Mechanism**:
  - Interactive selection cards to choose an account role: **Customer** (explore, book, and review stays) vs. **Host** (list and manage rental properties).
  - Admin role self-selection is strictly disallowed on the client and enforced by backend validation.
- **Profile Persistence**: Submits registration details to backend `/auth/register` with verified Bearer token to establish the `app_user` database record and synchronize client role state.
- **Automated Role-Based Routing**: Automatically forwards the user to their respective landing view upon registration completion (`/rentals` for Customer, `/host` for Host).
