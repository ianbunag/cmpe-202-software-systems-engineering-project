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


---

## 4. Customer Domain & Traveler Experience

The Customer domain delivers a frictionless vacation rental discovery and booking experience designed to handle complex travel constraints and provide complete pricing and property transparency.

### Multi-Criteria Search & Dynamic Filtering
Travelers can discover vacation accommodations through a multi-dimensional search interface tailored to vacation rental dynamics:
* **Trip Calendaring & Duration Boundaries**: Guests specify check-in dates and stay durations ranging from 1 to 14 nights, enforcing the platform’s vacation rental policy.
* **Arrival Window Preferences**: Guests select preferred check-in arrival times to match host operating hours and property check-in windows.
* **Party Size Capacity**: Guests filter properties capable of accommodating their travel group, supporting party sizes up to 50 guests.
* **Geographic Destination Filtering**: Users query destinations flexibly by specific street address, municipality, state, or postal code.
* **Immediate Availability Filtering**: Dynamic availability filtering evaluates existing booking reservations and host calendar blocks in real time, returning only properties with open calendar intervals matching requested travel dates.

### Google Places Autocomplete & Geospatial Resolution
Destination discovery incorporates the Google Places API to optimize user input and resolve geographic ambiguities:
* **Predictive Type-Ahead Suggestions**: As travelers type into the location search input, the system queries the Google Places autocomplete service, returning structured street, city, state, and country predictions.
* **Automatic Coordinate Resolution**: Selecting a suggested destination resolves its underlying geographic coordinates (latitude and longitude) and Place ID, eliminating manual address entry errors and feeding precise bounding coordinates to the mapping view.

### Synchronized Split-Screen Interactive Mapping
The rental discovery interface features a responsive split-screen layout combining listing cards with an interactive Google Maps instance:
* **Geospatial Pin Clustering**: Each approved listing matching active search criteria is rendered as an interactive marker placed at its exact geographic coordinates.
* **Bidirectional Map-Card Interaction**: Interacting with a property listing card automatically pans and smoothly re-centers the map onto the corresponding marker. Conversely, selecting a map marker highlights the associated property card and displays a summary overlay with title, nightly pricing, and primary photo.
* **Viewport Recalibration**: Adjusting search criteria or clearing location filters dynamically recalibrates map bounds to encompass all matching properties in view.

### Property Profiles & Information Transparency
Each property profile provides travelers with exhaustive details to support informed booking decisions:
* **Multi-Image Visual Showcase**: High-resolution photo galleries supporting multiple images with interactive thumbnail carousels.
* **Dynamic Cost Breakdown**: Transparent display of the nightly base rate alongside real-time calculated total stay costs based on selected trip duration, preventing hidden fee surprises.
* **Amenity & Capacity Highlights**: Detailed breakdowns of property amenities, verified sleeping configurations, and maximum guest capacities.
* **Host Operating Windows**: Clear display of host contact information, daily host operating schedules, and mandatory check-in and check-out arrival windows.
* **Verified Social Proof & Popularity Metrics**: Aggregated community ratings, review counts, and real-time daily booking popularity metrics displaying the number of times a property has been booked within the current day.

### Direct Booking & Reservation Lifecycle
* **Instant Reservation Execution**: Authenticated guests can initiate and confirm reservations directly for any verified open date range. The system enforces concurrency controls to prevent double-booking conflicts across overlapping dates.
* **Reservation Cancellation Management**: Travelers maintain direct visibility into their active and upcoming bookings, with self-service cancellation workflows that immediately update listing availability schedules and refresh platform occupancy metrics.

---

## 5. Host Domain & Property Lifecycle Management

The Host domain provides residential property owners with comprehensive controls to create, curate, price, and schedule vacation rental listings.

### Comprehensive Listing Creation & Editing Engine
Hosts manage the complete lifecycle of their properties through an intuitive multi-section publishing interface:
* **Core Listing Attributes**: Property title, long-form descriptions supporting extensive property narratives (1,000+ characters), nightly rental rates specified in US currency, and maximum guest limits.
* **Host Contact & Communication Channels**: Primary host contact telephone number, optional guest-facing contact email, and optional mailing address for guest correspondence.
* **Arrival Windows & Host Operations**: Mandatory arrival check-in and check-out hours alongside optional daily host operating schedules defining when hosts are reachable for guest inquiries.
* **Amenity Cataloging**: Granular selection of available conveniences, appliances, outdoor spaces, and accessibility features.

### Multi-Image Photo Gallery Management
Visual presentation is governed by a robust client-side media management pipeline:
* **Multi-Photo Upload Pipeline**: Supports simultaneous uploading of up to 10 high-resolution property photos per listing.
* **Interactive Thumbnail Controls**: Hosts preview uploaded imagery in a responsive grid, verify visual quality, adjust display sequences, and delete individual images before submitting the listing.
* **Optimized Image Ingestion**: Images are processed with strict MIME-type validation and persisted within relational binary storage, ensuring atomic association between listings and their visual assets.

### Geospatial Address Resolution & Precision Geocoding
To ensure accurate public map placement and localized search indexing:
* **Integrated Location Lookup**: Hosts utilize integrated Google Places address resolution during listing creation to normalize street addresses, municipalities, states, and postal codes.
* **Automated Coordinate Pinpointing**: Geographic coordinates (latitude and longitude) are resolved automatically upon address selection, guaranteeing that properties appear precisely on the customer discovery map without requiring manual coordinate inputs.

### Two-Tier Availability Calendar Scheduling
To accommodate flexible rental operations, the platform implements a two-tier scheduling engine:
* **Default Recurring Weekly Schedules**: Hosts establish recurring weekly availability windows by designating bookable time ranges for individual days of the week (Sunday through Saturday).
* **Date-Specific Calendar Overrides**: Hosts can define specific calendar date overrides to either open custom unlisted booking hours or block specific dates from customer reservations (e.g., personal owner use or scheduled property maintenance).
* **Automated Schedule Reconciliation**: The booking engine dynamically overlays recurring weekly rules, date-specific overrides, and confirmed customer reservations to present an accurate, real-time schedule of bookable nights.

### Portfolio Governance & Soft-Deletion Architecture
* **Centralized Host Workspace**: An operational dashboard summarizing all listings owned by the authenticated host, displaying listing status, nightly rates, approval states, and booking counts.
* **Non-Destructive Soft-Deletion**: When a host deletes a listing, the platform executes a soft-delete operation. The listing is instantly removed from public search results and prevented from accepting future bookings, while preserving all underlying records, historical bookings, and financial analytics for administrative reporting.

---

## 6. Administrative Oversight & Marketplace Governance

The Administrative domain equips platform moderators and business analysts with tools to verify listings, maintain quality standards, and monitor economic activity.

### Listing Review & Approval Moderation Queue
To ensure trust, safety, and listing accuracy across the marketplace:
* **Mandatory Pre-Publication Verification**: All newly created listings are placed into a pending approval queue upon submission. Newly submitted properties remain unindexed and hidden from public customer search results until an administrator conducts a compliance review.
* **Moderator Inspection & Authorization**: Administrators inspect submitted listing descriptions, pricing sanity, photo quality, contact details, and location coordinates. With a single click, administrators approve listings, which timestamps the record and triggers immediate indexing into the public marketplace.

### Content Moderation & Rapid De-Indexing
* **Removal of Non-Compliant Inventory**: Administrators possess universal moderation authority to unpublish and remove listings that violate platform guidelines, contain inaccurate descriptions, or exhibit fraudulent activity.
* **Immediate Search Eviction**: Moderated listings are immediately purged from active search indices, while preserving historical reservation audit trails.

### Multi-Dimensional Business Analytics Dashboard
The administrative portal includes an analytical dashboard delivering cross-sectional visibility into rental performance and booking patterns:
* **Dynamic Timeframe Analysis**: Administrators toggle analytical aggregations across 30, 60, and 90-day historical and forward-looking time windows to track seasonal demand trends.
* **Geographic & Postal Code Segmentation**: Metric filtering can be localized by postal code, allowing administrators to evaluate localized market density, regional pricing dynamics, and localized occupancy rates.
* **Host Filtering & Account Aggregation**: Metrics can be filtered to isolate individual host accounts or aggregated across the entire host population for platform-wide market analysis.

### Operational Capacity & Audit Metrics
* **Inventory Overview Cards**: Real-time summary cards displaying total approved active listings alongside cumulative removed properties.
* **Pending Moderation Counter**: Prominent queue metrics indicating the volume of submitted listings awaiting administrative review.
* **Occupied Nights Completed**: Total cumulative nights travelers stayed at properties within the preceding timeframe, measuring historical platform utilization.
* **Reserved Nights Scheduled**: Total forward-looking nights booked across upcoming calendar intervals, providing demand forecasting.
* **Cancellation Audit & Listing Breakdown Table**: Detailed data grid detailing listing names, host identities, postal codes, approval timestamps, occupied nights, reserved nights, and comprehensive stay cancellation histories.

---

## 7. Unified Identity, Authentication & Role Onboarding

BAYJbnb implements a federated, role-based identity management system that balances user convenience with access control and data security.

### Dual-Method Authentication
* **Google Single Sign-On (SSO)**: One-click federated authentication utilizing Google Identity Platform (Firebase Authentication), allowing users to authenticate securely with existing Google credentials without creating separate passwords.
* **Email & Password Authentication**: Standard email and password sign-in for users preferring traditional credential pairs, managed via secure client-side cryptographic exchange.

### First-Time Profile Onboarding & Dynamic Role Selection
* **Automatic New User Detection**: When a user authenticates via Google SSO or email for the first time, the platform detects the absence of a corresponding local user record and smoothly redirects them to an onboarding flow.
* **Profile Confirmation & Role Assignment**: The user confirms their public display name and explicitly selects their primary operational persona:
  * **Customer**: Configures the account for discovering, reviewing, and reserving vacation rentals.
  * **Host**: Configures the account for listing properties, managing galleries, setting schedules, and reviewing host analytics.
* **Privilege Escalation Protection**: The onboarding workflow strictly restricts self-service role selection to Customer or Host. Administrative privileges cannot be self-assigned during onboarding and require direct administrative database provisioning, mitigating unauthorized privilege escalation.

### Role-Based Access Control (RBAC) & Dynamic Routing
* **Deterministic Workspace Routing**: Upon successful authentication and token verification, the application examines the user's role and routes them directly to their corresponding workspace (Customers to rental search, Hosts to listing management, and Admins to the moderation and analytics portal).
* **Server-Side Authorization Enforcement**: All downstream API endpoints enforce strict role verification middleware. Customer endpoints reject unauthorized host modifications, host endpoints verify resource ownership before permitting edits, and administrative endpoints strictly mandate verified administrator credentials.
