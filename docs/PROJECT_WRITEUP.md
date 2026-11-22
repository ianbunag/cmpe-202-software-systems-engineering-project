# BAYJbnb: Cloud-Native Vacation Rental Management & Booking Platform

## 1. Executive Summary

BAYJbnb is an enterprise-grade, cloud-native vacation rental management and booking platform modeled after modern hospitality marketplaces such as Airbnb. The system provides an end-to-end digital ecosystem serving three core stakeholder groups: travelers seeking short-term vacation stays, property hosts listing and monetizing residential accommodations, and platform administrators governing marketplace integrity and analyzing performance metrics.

The platform is designed around a decoupled, service-oriented architecture featuring an interactive Single Page Application (SPA) frontend and a high-throughput RESTful API backend. Operating across a multi-cloud topology anchored on Amazon Web Services (AWS), Google Cloud Platform (GCP), Cloudflare, and GitHub, BAYJbnb balances enterprise-grade scalability, zero-trust network security, and rigorous cost optimization. 

The production backend runs on serverless container infrastructure using AWS ECS Fargate across multiple Availability Zones, dynamically adjusting compute capacity via target-tracking auto-scaling policies. Static web assets are globally distributed through AWS S3 and the AWS CloudFront content delivery network. A dedicated staging environment leverages containerized microservices within the same managed Virtual Private Cloud (VPC), multiplexed behind a shared Application Load Balancer for maximum cost efficiency. All infrastructure and cloud resources are managed programmatically through declarative Infrastructure as Code (IaC) using Terraform Cloud, paired with fully automated CI/CD delivery pipelines in GitHub Actions.

---

## 2. Platform Overview & Core Capabilities

BAYJbnb addresses the complexities of multi-tenant vacation rental operations through three role-tailored operational domains, unified authentication, and resilient cloud hosting:

### Role-Based Operational Domains
* **Customer Vacation Rental Experience**: Enables travelers to discover, filter, and inspect verified rental properties. Features include flexible arrival windows, stay duration constraints (1 to 14 nights), party size specifications up to 50 guests, address autocomplete via Google Places, interactive split-screen geospatial mapping via Google Maps, comprehensive property profiles with multi-image galleries, and direct reservation and booking cancellation workflows.
* **Host Listing & Schedule Management**: Empowers property owners to publish and manage vacation rental inventory. Hosts maintain property profiles, set nightly rates and maximum guest limits, upload multi-photo galleries, configure host operating hours and check-in arrival windows, and establish granular availability calendars supporting recurring weekly schedules and date-specific reservation overrides.
* **Administrative Oversight & Market Analytics**: Provides platform moderators and business analysts with operational control. Administrators review and approve newly submitted listings prior to public catalog indexing, remove inaccurate or non-compliant properties, and monitor platform health via an interactive analytics dashboard displaying booking volumes, occupied nights, reserved nights, and cancellation rates across 30, 60, and 90-day intervals filterable by postal code and host.

### Platform Foundation & Architectural Pillars
* **Decoupled Single Page Application (SPA)**: Clear structural separation between presentation and backend services, communicating strictly over stateless JSON REST APIs to enforce clean boundaries and independent deployment lifecycles.
* **Dual-Environment Multi-Cloud Topology**:
  * *Production Environment*: High-availability, multi-AZ deployment leveraging serverless container orchestration (AWS ECS Fargate), managed relational persistence (AWS RDS MySQL 8.4), global edge acceleration (AWS CloudFront), and centralized TLS 1.3 termination (AWS Application Load Balancer).
  * *Staging Environment*: Cost-effective continuous deployment environment hosted on containerized Linux compute within a dedicated VPC subnet, utilizing host-based routing behind the production load balancer to eliminate duplicate networking costs and avoid cleartext transit over the public internet.
* **Zero-Secret Identity & Cryptographic Security**: Leverages Google Identity Platform (Firebase Authentication) for federated Google Single Sign-On and email credentials, combined with local RS256 cryptographic verification of JSON Web Tokens (JWTs) against Google's public x509 certificates. This eliminates server-side API keys, database session lookups, and secret sprawl.
* **Reproducible Infrastructure as Code (IaC)**: 100% of cloud resources—including VPC networking, subnets, route tables, security groups, load balancer listeners, ECS clusters, RDS instances, DNS records, and IAM policies—are declared in Terraform with remote state management and distributed concurrency locking in Terraform Cloud.

---

## 3. Technology Matrix & Architectural Rationale

The platform's technical stack was selected to prioritize operational reliability, strong typing and data validation, minimal operational overhead, and strict architectural separation.

### Technology Stack Matrix

| Tier | Technologies / Services | Version / Specification | Architectural Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Presentation** | React, Vite, Material UI (MUI), Emotion | React 18, Vite 5, MUI 5 | Declarative single-page interface, rapid component styling, responsive design system, and optimized asset bundling. |
| **Routing & Navigation** | React Router | React Router 6 (Declarative Mode) | Declarative client-side routing, nested layout wrappers, and URL-driven state synchronization. |
| **Backend API Services** | Node.js, Express.js | Node.js LTS, Express 4 | Lightweight, asynchronous, event-driven REST API layer handling request routing, validation, and role authorization. |
| **Database & Persistence** | MySQL, Knex.js, `mysql2` | MySQL 8.4 LTS, Knex 3 | Relational data persistence, connection pooling, programmatic migrations, raw SQL DDL control, and fluent query composition. |
| **Identity & Authentication** | Google Cloud Identity / Firebase Auth | Firebase JS SDK, Google x509 Certs | Federated Google SSO, password credential management, client-side JWT token issuance, and server-side RS256 cryptographic verification. |
| **Geospatial & Mapping** | Google Maps Platform | Maps JavaScript API, Places API (New) | Interactive map rendering, dynamic geographic pin clustering, and real-time destination address autocomplete. |
| **Containerization** | Docker, Docker Compose | Docker Engine 24+, Compose v2 | Uniform container packaging for backend APIs, local development isolation, and multi-service staging orchestration. |
| **Compute Infrastructure** | AWS ECS Fargate, AWS EC2 | Serverless Container Compute, Linux VM | Multi-AZ auto-scaled production container tasks and single-host containerized staging compute. |
| **Networking & Load Balancing**| AWS Application Load Balancer (ALB), VPC | ALB with Host-Based Routing, Custom VPC | Centralized ingress, TLS 1.3 termination, path/host multiplexing, and network micro-segmentation across public/private subnets. |
| **Content Delivery & Storage**| AWS S3, AWS CloudFront, AWS ACM | S3 Standard, CloudFront CDN, Managed ACM | Static frontend asset hosting, worldwide edge caching, sub-millisecond asset delivery, and automated TLS certificate management. |
| **Database as a Service** | AWS RDS (Relational Database Service) | MySQL 8.4 Community Edition | Managed, automated relational database hosting in private subnets with automated backups and encryption at rest. |
| **Secret Management** | AWS Secrets Manager | Native AWS KMS Encryption | Centralized runtime credential injection for database credentials, third-party tokens, and deployment keys. |
| **Domain & DNS Routing** | Cloudflare DNS | Cloudflare Managed Anycast DNS | Global Anycast DNS resolution, apex and subdomain CNAME routing to CloudFront and AWS ALB endpoints. |
| **Infrastructure as Code** | HashiCorp Terraform | Terraform v1.5+, Terraform Cloud | Declarative multi-cloud resource provisioning, remote state management, and team concurrency locking. |
| **Continuous Integration** | GitHub Actions, GHCR | GitHub Actions Workflows, GHCR Docker Registry | Automated unit testing, linting, secret scanning, CI-isolated frontend compilation, container publishing, and automated deployments. |

### Architectural Rationale

* **Decoupled Single Page Application vs. Monolithic Server-Rendered UI**: Separating the frontend React application from the Express backend establishes a strict boundary. The backend operates purely as a stateless JSON API, enabling independent scaling, simplified testing, and the capability to support alternative clients (such as mobile applications) without backend modifications.
* **Knex.js Query Builder vs. Full Object-Relational Mappers (ORMs)**: Rather than adopting a heavy ORM such as Sequelize or TypeORM, the platform utilizes Knex.js as a query builder with raw SQL Data Definition Language (DDL) for migrations. This provides absolute fidelity with MySQL 8.4 features—such as strict composite check constraints, binary image blobs, and composite performance indexes—while avoiding ORM performance penalties, unpredictable query generation, and complex object hydration.
* **AWS ECS Fargate vs. Traditional EC2 Auto Scaling Groups**: Running production containers on serverless AWS Fargate eliminates the administrative burden of managing virtual machine operating systems, kernel patching, Docker daemon maintenance, and custom machine images (AMIs). Fargate tasks launch in approximately 30 seconds compared to 4–6 minutes for EC2 VM initialization, enabling rapid auto-scaling in response to sudden traffic surges while permitting immediate compute teardown to zero cost when idle.
* **Centralized Application Load Balancer Multiplexing**: Instead of deploying independent load balancers for production APIs and staging environments, the architecture routes all ingress traffic through a unified Application Load Balancer. Using host-based routing rules, traffic intended for staging is forwarded directly to the private staging host, and production traffic is distributed across ECS Fargate tasks. This configuration provides enterprise-grade TLS 1.3 termination and VPC isolation for staging at zero marginal infrastructure cost.
* **Public-Key Cryptographic Verification vs. Stateful Session Stores**: By validating Firebase JWTs using Google's publicly rotated x509 certificates and RS256 signatures, the backend verifies user identity and token validity locally in memory. This design eliminates the need for shared HMAC session secrets, backend database session lookups, or centralized session stores like Redis, enhancing API throughput and horizontal scalability.
