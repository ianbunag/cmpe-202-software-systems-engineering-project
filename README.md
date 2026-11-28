# CMPE-202 Software Systems Engineering Project

## Team BAYJ

| Name | Role | GitHub URL | Email |
| :--- | :--- | :--- | :--- |
| **B**ryce Takaha | Software Engineer (Customer) | [BryTak1](https://github.com/BryTak1) | bryce.takaha@sjsu.edu |
| **A**lexander Barbieri | Software Engineer (Admin) | [nonsense-factory](https://github.com/nonsense-factory) | alexander.barbieri@sjsu.edu |
| **Y**inlong Mi | Software Engineer (Host) | [mylcd](https://github.com/mylcd) | yinlong.mi@sjsu.edu |
| **J**ohn Ian Buñag | Software Engineer (Foundation / Cloud) | [ianbunag](https://github.com/ianbunag) | johnian.bunag@sjsu.edu |

### Areas of Contribution

- **Bryce Takaha:** Owned the end-to-end Customer rental discovery, booking, and review experience, from initial architecture and schema design to frontend and API implementation.
  - **Architecture & Data Modeling:** Designed the Customer UML component diagram and Customer database schema.
  - **Rental Discovery & Details:** Implemented the Customer Rentals search page and Listing Details page.
  - **Bookings & Reviews:** Built the Customer Bookings page and worked on Add Review functionality.

- **Alexander Barbieri:** Owned platform moderation and administrative analytics, enabling administrators to review listings and monitor marketplace metrics.
  - **Architecture & Data Modeling:** Designed the Admin UML component diagram and Admin database schema.
  - **Analytics & Moderation:** Implemented the Admin Analytics Dashboard, worked on the Admin Approvals Queue, and collaborated on Admin Listings Management.

- **Yinlong (Eric) Mi:** Owned the Host property lifecycle and analytics workflows, covering listing creation, editing, deletion, availability scheduling, and host metrics.
  - **Architecture & Data Modeling:** Designed the Host UML component diagram and Host database schema (including listing availability and validations), and reviewed overlapping Admin schema definitions.
  - **Listing Management:** Implemented the Create Listing page with backend API integration, Host Listing Details, Edit Listing page, Delete Listing API, and listing availability configuration.
  - **Host Analytics:** Worked on the Host Dashboard and Analytics.

- **John Ian Buñag:** Owned repository scaffolding, cloud infrastructure, authentication, shared UI/API foundations, and Scrum project documentation.
  - **Infrastructure & Database:** Scaffolded the repository and application framework, containerized MySQL with schema migrations and seeding, and provisioned AWS staging and auto-scaled production infrastructure via Terraform.
  - **Authentication & Shared Foundations:** Implemented Google SSO login, unified registration, RBAC middlewares, the public landing page, global navigation bar, and 404/403 error handlers.
  - **Cross-Domain Support & Cleanup:** Integrated Google Maps address search and map rendering into Customer pages, collaborated on Admin Listings Management, and removed boilerplate example code.
  - **Documentation & Scrum Facilitation:** Created wireframes and deployment diagrams, maintained project documentation, and managed Sprint wrap-ups.

## Environments

All frontend and API endpoints support a [`/version`](https://bayjbnb-api.ianbunag.dev/version) route returning deployment and build metadata.

### Production
- **Application**: [https://bayjbnb.ianbunag.dev](https://bayjbnb.ianbunag.dev) ([/version](https://bayjbnb.ianbunag.dev/version))
- **API**: [https://bayjbnb-api.ianbunag.dev](https://bayjbnb-api.ianbunag.dev) ([/version](https://bayjbnb-api.ianbunag.dev/version))
- **Production Guide**: [docs/PRODUCTION_ENVIRONMENT.md](docs/PRODUCTION_ENVIRONMENT.md)

### Staging
- **Application**: [https://staging.bayjbnb.ianbunag.dev](https://staging.bayjbnb.ianbunag.dev) ([/version](https://staging.bayjbnb.ianbunag.dev/version))
- **API**: [https://staging-api.bayjbnb.ianbunag.dev](https://staging-api.bayjbnb.ianbunag.dev) ([/version](https://staging-api.bayjbnb.ianbunag.dev/version))
- **Staging Guide**: [docs/STAGING_ENVIRONMENT.md](docs/STAGING_ENVIRONMENT.md)

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [INFRASTRUCTURE.md](INFRASTRUCTURE.md)
## Documentation

- [Design Decisions](docs/DESIGN_DECISIONS.md)
- [Diagrams](docs/DIAGRAMS.md)
- [Wireframes & Features](docs/WIREFRAMES_AND_FEATURES.md)
- [XP Core Values (Simplicity & Respect)](docs/JOURNAL.md#xp-core-values-simplicity--respect)
- [Completed Tasks](https://github.com/users/ianbunag/projects/4/views/8)
- [Current Sprint](https://github.com/users/ianbunag/projects/4/views/9)
- [Backlog](https://github.com/users/ianbunag/projects/4/views/1)
- Sprint #1 (09/14-09/27)
  - [Journal](docs/JOURNAL.md#sprint-1-0914-0927)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/2)
  - [Burndown chart](docs/burndown-charts/sprint-1.png)
- Sprint #2 (09/28-10/11)
  - [Journal](docs/JOURNAL.md#sprint-2-0928-1011)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/3)
  - [Burndown chart](docs/burndown-charts/sprint-2.png)
- Sprint #3 (10/12-10/25)
  - [Journal](docs/JOURNAL.md#sprint-3-1012-1025)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/4)
  - [Burndown chart](docs/burndown-charts/sprint-3.png)
- Sprint #4 (10/26-11/08)
  - [Journal](docs/JOURNAL.md#sprint-4-1026-1108)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/5)
  - [Burndown chart](docs/burndown-charts/sprint-4.png)
- Sprint #5 (11/09-11/22)
  - [Journal](docs/JOURNAL.md#sprint-5-1109-1122)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/6)
  - [Burndown chart](docs/burndown-charts/sprint-5.png)
- Sprint #6 (11/23-12/06)
  - [Journal](docs/JOURNAL.md#sprint-6-1123-1206)
  - [Sprint board](https://github.com/users/ianbunag/projects/4/views/7)
  - [Burndown chart](docs/burndown-charts/sprint-6.png)
- [Project Specification](docs/PROJECT_SPEC.md)

## Implementation Patterns

- **Stateless UI**: State is never tracked in the application. If data changes, navigate to another page or refresh the current page.
- **HTTP Verbs**: Use appropriate HTTP methods for API requests:
  - `GET`: Retrieve a resource (read-only).
  - `POST`: Create a new resource.
  - `PUT`: Replace an entire resource.
  - `PATCH`: Partially update an existing resource.
  - `DELETE`: Remove a resource.
- **Naming Conventions**:
  - **Files & directories**: `kebab-case` / dash-case (e.g., `user-profile.tsx`, `auth-service.ts`).
  - **React components**: `PascalCase` (e.g., `UserProfile`, `ListingCard`).
  - **Functions & methods**: `camelCase` (e.g., `fetchListingById`, `formatCurrency`).
 