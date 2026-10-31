# Design Decisions

This document tracks architectural and design decisions made by Team BAYJ, capturing context, rationale, and tradeoffs across the project lifecycle.

---

## Do not support video uploads for implementation simplicity

- **Date:** 09/18/2026
- **Status:** Accepted
- **Context:** The project specification mentions supporting *"Photos and/or videos"* for vacation rental listings.
- **Decision:** The application will support photo uploads only and omit video upload capabilities.
- **Rationale:** Video processing and storage add unnecessary complexity and overhead, whereas photo galleries sufficiently satisfy listing showcase requirements.

---

## Adopt Decoupled Single Page Application (SPA) Architecture

- **Date:** 09/22/2026
- **Status:** Accepted
- **Context:** The system requires an architectural approach that satisfies complex user interface interactions while strictly enforcing an API boundary between the client and server.
- **Decision:** Adopt a decoupled Single Page Application (SPA) architecture consisting of a standalone React frontend and an independent Express backend communicating strictly via HTTP.
- **Rationale:** Separating the frontend and backend establishes a clean separation of concerns, enables robust state management for dynamic UI, and strictly enforces the required API boundary.
- **Trade-offs:**
  - Requires managing two separate local servers during development.
  - Introduces a steeper initial learning curve for team members.

---

## Adopt Knex.js Query Builder for Database Access

- **Date:** 09/22/2026
- **Status:** Accepted
- **Context:** The application requires a database access strategy to interact with a relational database from the Node.js/Express backend while maintaining readable and maintainable query code.
- **Decision:** Adopt Knex.js as a SQL query builder instead of a full ORM or raw SQL queries.
- **Rationale:** Knex.js provides intuitive method chaining that mirrors natural SQL clauses, offers a balanced learning curve with predictable query outputs, and avoids heavy ORM abstraction.
- **Trade-offs:**
  - Requires learning a library-specific API for constructing complex joins and subqueries.

---

## Adopt Material UI (MUI) for Frontend Component Styling

- **Date:** 09/22/2026
- **Status:** Accepted
- **Context:** The application requires a consistent frontend UI component and styling strategy that accelerates interface development without writing extensive custom CSS stylesheets.
- **Decision:** Adopt Material UI (MUI) pre-built React components, controlling layout and appearance through component props, and theme variables.
- **Rationale:** Pre-built components provide polished, interactive elements out of the box and eliminate the need to write and maintain custom CSS files.
- **Trade-offs:**
  - Requires learning specific component APIs and navigating occasional complexities when overriding default styles.

---

## Adopt Unified Google SSO and Email Authentication with Public Key Token Verification and Bearer Header Transport

- **Date:** 10/16/2026
- **Status:** Accepted
- **Context:** The application requires a secure, unified authentication system that supports both Google Single Sign-On (SSO) and traditional Email/Password credentials across distinct user roles (Customer, Host, Admin). It must prevent client-side credential exposure, avoid unnecessary server-side secrets, and gracefully handle first-time user role onboarding.
- **Decision:** Adopt Firebase Authentication on the frontend for credential exchange, standard `Authorization: Bearer <idToken>` headers on API requests, local cryptographic RS256 verification using Google's public x509 certificates, database-driven role resolution (`app_user` table), and client state synchronization.
- **Rationale:** 
  - Offloads credential handling and OAuth redirect infrastructure to Google/Firebase while preserving full backend ownership over user identities, roles, and authorization rules in MySQL.
  - Verifying tokens against Google's public x509 certificates eliminates the need for backend API keys (`FIREBASE_API_KEY`) or HMAC session secrets (`SESSION_SECRET`).
  - Passing ID tokens via Bearer headers eliminates cross-origin cookie sharing complexity, `SameSite` quirks, and manual cookie refresh synchronizations. Firebase SDK handles silent background token refresh automatically.
  - New users authenticating via Google SSO are cleanly detected as `unregistered` and guided through an inline role onboarding flow (Customer vs. Host) with strict backend rejection of self-assigned Admin privileges.
- **Trade-offs:**
  - Requires caching Google's public certificates on the backend with appropriate TTL (`Cache-Control`).
  - Frontend API calls attach the Bearer token dynamically via an `apiFetch` wrapper.

---

## Adopt Knex Migrations with Raw SQL DDL and Future Object Notation for Mock Data Seeding

- **Date:** 10/30/2026
- **Status:** Accepted
- **Context:** The project requires a reliable, reproducible local database provisioning and schema migration strategy for local development and CI/CD environments. The team needed to choose a migration framework and determine whether to express schema definitions and data seeding via raw SQL or query builder object chaining.
- **Decision:** 
  1. Adopt **Knex.js migrations** as the project migration runner, managed via npm scripts in `backend/package.json`.
  2. Implement **raw SQL queries** (`await knex.raw(...)`) inside migration files for DDL table creation, constraints, and indexes.
  3. Plan to use **Knex object notation / chaining** (`knex('table').insert(...)`) for subsequent mock data seeding scripts.
- **Rationale:**
  - **Reusing Knex for Migrations:** Knex is already a core backend dependency for database querying. Utilizing its built-in migration runner avoids introducing additional external tools (like Flyway, Liquibase, or db-migrate), leverages existing connection pooling via `mysql2`, and provides built-in migration tracking (`knex_migrations`) and rollback functionality.
  - **Raw SQL for Migrations:** Using raw SQL statements within `await knex.raw(...)` provides immediate familiarity and ease of use for developers writing standard DDL. It also guarantees exact fidelity with MySQL-specific features—such as `LONGBLOB` types, complex composite `CHECK` constraints, and tailored multi-column indexes—without fighting query builder abstraction layers.
  - **Object Notation for Future Seeding:** While DDL definitions are clearer in raw SQL, data seeding benefits significantly from Knex's fluent object chaining. Inserting mock data using Javascript objects (`knex('table').insert([...])`) simplifies bulk inserts, programmatic record generation, foreign key mapping, and date/timestamp handling without fragile SQL string formatting or escaping.
- **Trade-offs:**
  - Raw SQL migrations are coupled to the MySQL dialect rather than being database-agnostic (acceptable given our AWS RDS MySQL and local MySQL 8.4 stack).
  - Schema changes must be written as explicit raw SQL rather than auto-generated through schema builder methods.
