# High-Level Infrastructure Overview

This document provides a concise, high-level summary of the BAYJbnb application architecture as visualized in the deployment diagram. The architecture is a modern, cloud-native deployment split across two distinct environments: Production and Staging.

![Deployment Diagram](deployment-diagram.png)

## 1. Architectural Strategy

The system utilizes a multi-cloud approach, leveraging best-in-class services from AWS, Google Cloud Platform (GCP), Cloudflare, GitHub, and HashiCorp. It is designed with automated CI/CD for Staging, while Production releases are intentionally orchestrated through Infrastructure as Code (Terraform).

The infrastructure is logically partitioned into two environments:

* **Production:** A highly available, scalable, and serverless environment designed for end-user traffic.

* **Staging:** A cost-effective, single-node hybrid host used for testing and continuous deployment.

## 2. Core Cloud Providers & Components

### Amazon Web Services (AWS) - The Core Hosting Platform

AWS acts as the primary backbone for hosting the application's compute, storage, and database layers within a secure Virtual Private Cloud (VPC).

* **Content Delivery (Frontend):** The Production React SPA is hosted as static assets on **AWS S3** and distributed globally via **AWS CloudFront** (CDN).

* **Traffic Routing:** An **AWS Application Load Balancer (ALB)** serves as the central ingress point for backend APIs and staging traffic, handling TLS termination via **AWS Certificate Manager**.

* **Production Compute (Backend):** The Production Express API runs on **AWS ECS Fargate**, a serverless container orchestration service distributed across two Availability Zones. It uses Application Auto Scaling configured with a target tracking policy maintaining **70% average CPU utilization**, scaling between a **minimum of 2 tasks** and a **maximum of 4 tasks**.

* **Staging Compute:** The Staging environment runs on a single **AWS EC2** instance, utilizing Docker Compose to host the frontend, backend, and a containerized MySQL 8.4 database inside a public subnet.

* **Database (Production):** Persistent relational data is stored in **AWS RDS (MySQL 8.4)**, accessed by both the Production Fargate tasks and CI/CD database migration runners.

* **Security:** Sensitive credentials and environment variables are securely injected into containers at runtime via **AWS Secrets Manager**.

* **Cost Optimization:** A Terraform production killswitch (`enable_production`) allows the complete teardown of Fargate compute resources to reduce costs when idle.

### Cloudflare - DNS Management

* **Cloudflare DNS** handles all domain name resolution, routing incoming client requests to either the AWS CloudFront edge (for the production frontend) or the AWS ALB (for APIs and staging).

### Google Cloud Platform (GCP) - External APIs

* **Google Identity Platform (Firebase):** Manages user authentication, handling Google SSO and secure JWT token issuance.

* **Google Maps Platform:** Provides the necessary APIs for map rendering and place autocomplete features within the client application.

### GitHub - CI/CD & Artifacts

* **GitHub Repositories:** Hosts the application and infrastructure source code.

* **GitHub Actions:** Automates the CI/CD pipeline, building images, executing RDS database migrations, and triggering Ansible deployment scripts over SSH.

* **GitHub Container Registry (GHCR):** Stores the built Docker container images to be pulled by AWS compute resources.

### HashiCorp - Infrastructure as Code

* **HCP Terraform (Terraform Cloud):** Securely manages the Terraform state, providing distributed locking to prevent conflicting infrastructure updates from developer workstations.

### Local Environment

* **Developer Workstation:** Local environment utilizing Docker Engine and the Terraform CLI to manage remote state and deploy infrastructure.

## 3. High-Level Data Flow

1. **Client Requests:** Users interact with the React SPA on their client devices. DNS lookups are resolved by Cloudflare.

2. **Frontend Delivery:** For Production, web traffic fetches the UI from CloudFront. For Staging, traffic routes through the ALB to the EC2 instance.

3. **API Routing & Token Verification:** API requests from the client carry Google Identity JWTs and are routed through the AWS ALB, which forwards traffic to internal ECS Fargate tasks. Fargate tasks verify incoming tokens against Google's public keys via Firebase Auth.

4. **Database Operations:** The backend containers execute database queries against the AWS RDS instance to retrieve or persist application data.

5. **Automated Staging Deployment:** When code is merged, GitHub Actions pushes new images to GHCR and triggers automated updates on the Staging EC2 host.

6. **Manual Production Deployment:** When changes are available, Terraform apply migrates the RDS database and triggers updates on the Fargate nodes.