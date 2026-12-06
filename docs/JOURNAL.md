# Journal

This document records Team BAYJ's Scrum activities across each sprint, including sprint planning notes, daily scrum updates, and sprint retrospectives.

## Team Working Agreement & Project Kickoff

### Team & Introductions
- **Team Name**: BAYJ
- **Members & GitHub Handles**:
  - Bryce (Customer): [BryTak1](https://github.com/BryTak1)
  - Alex (Admin): [nonsense-factory](https://github.com/nonsense-factory)
  - Yinlong / Eric (Host): [mylcd](https://github.com/mylcd)
  - John (Foundation / Cloud): [ianbunag](https://github.com/ianbunag)

### Agile Workflow & Project Management
- **AI Usage**: Approved across the entire lifecycle for creating tickets, summarizing weekly meetings, and application development.
- **Meetings**: Scheduled for 1 day per session or via Discord sub-channels. Modes include asynchronous Discord discussions, synchronous video calls with Google Docs for notes, and meetings held before class.
- **Backlog & Tracking**: Managed using GitHub Projects combined with Google Sheets for the burndown chart.
- **XP Core Values**: Simplicity and Respect.
- **Task Breakdown**: Tasks will be broken down per feature. Wireframes and architectural diagrams (database table design for the whole application and high-level data flow) will be created before implementation starts, with low-level diagrams created optionally per feature.
- **Code Reviews**: Not required; individuals should focus on ensuring code works and nothing breaks.

### Tech Stack & Architecture
- **Repositories**: Separate frontend and backend repositories using TypeScript/JavaScript (framework to be decided via a dedicated ticket).
- **Database**: Relational database.
- **Local Development**: Containerized with Docker.
- **Cloud Provider**: AWS.
- **Additional Focus**: Security.

### Component Ownership
- **Separation Strategy**: Organized by feature rather than discipline.
- **Assignments**:
  - **Admin**: Alex
  - **Host**: Eric
  - **Customer**: Bryce
  - **Foundation / Cloud**: John

## XP Core Values: Simplicity & Respect

Throughout the project, Team BAYJ emphasized **Simplicity** and **Respect** as our guiding XP core values:

### Simplicity
- **Focused Scope:** Kept listing media to photo uploads only, omitting video processing and streaming overhead while still meeting showcase requirements.
- **Stateless UI & URL-Driven State:** Avoided complex client-side state stores and cache synchronization by keeping the React UI stateless and refreshing data on navigation.
- **Lightweight Tooling & Direct Abstractions:** Used Knex.js with raw SQL migrations instead of a heavy ORM, Material UI (MUI) components instead of custom CSS stylesheets, and `LONGBLOB` photo storage inside a single database transaction rather than a separate S3 pre-signed upload pipeline.
- **Stateless Auth & Lean Infrastructure:** Verified Firebase JWTs locally against Google's public x509 certificates (no backend session store or API keys) and routed staging behind the shared Application Load Balancer via host-based rules rather than provisioning duplicate load balancers.

### Respect
- **Async-First Collaboration & Schedule Flexibility:** Acknowledged that all teammates were balancing other courses, projects, and external work commitments. In-person meetings were not required; instead, the team coordinated primarily asynchronously via Discord alongside brief before-class or video syncs.
- **No-Blame Sprint Rollovers:** Teammates communicated limited availability transparently in standups, and unfinished tickets were rolled over cleanly without blame.
- **Autonomous Domain Ownership:** Each member owned a distinct feature domain (Customer, Host, Admin, Foundation/Cloud) with mutual trust in implementation decisions.
- **Protecting Shared Contracts & Unblocking Teammates:** Cross-reviewed overlapping database schemas before running migrations to avoid breaking other domains, and stepped in to help across domain boundaries (such as Google Maps integration on Customer pages and Admin listings moderation).

## Sprint #1 (09/14-09/27)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/2)

<details>
<summary>View Sprint #1 Burndown Chart</summary>

![Sprint 1 Burndown Chart](burndown-charts/sprint-1.png)

</details>

### Sprint Planning

For Sprint 1 (09/14–09/27), the team committed to 47 story points across 11 tasks focused on laying foundational architecture and ramping up on the project tech stack. Our initial priorities involve scaffolding the project repository and application framework, provisioning a shared development database, and defining a global styling strategy. In parallel, team members are creating high-level UML component diagrams for the Customer, Admin, and Host domains to align on architecture before implementation begins, while conducting dedicated tooling spikes to gain familiarity with the required development environment and libraries.

### Daily Scrum #1

- **Bryce**: Completed the Customer UML component diagram. Next focus is beginning the tooling spike to get familiar with the project stack. No blockers.
- **Alex**: Worked on admin feature architecture and is currently in progress on the Admin UML component diagram. Next steps are completing the diagram and starting the tooling spike. No blockers.
- **Yinlong**: Completed the Host UML component diagram. Next steps involve starting the tooling spike to prepare for host feature development. No blockers.
- **John**: Completed the initial repository and project scaffolding. Next priorities are scaffolding the application framework and provisioning the shared development database. No blockers.

### Daily Scrum #2

- **Bryce**: Explored the tech stack further and worked through the database schema design for customers. Next steps are selecting and implementing a general task from the backlog. No blockers.
- **Alex**: Spent time familiarizing himself with the chosen tech stack. Next steps are picking up a story from the backlog to begin implementation by Tuesday or Wednesday. No blockers.
- **Yinlong**: Busy with other project commitments. Next steps are continuing work on the tooling spike ticket. No blockers.
- **John**: Started configuring the group AWS account, team access permissions, and the shared database. Next steps are continuing database setup and provisioning the frontend and backend services. No blockers.

## Sprint #2 (09/28-10/11)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/3)

<details>
<summary>View Sprint #2 Burndown Chart</summary>

![Sprint 2 Burndown Chart](burndown-charts/sprint-2.png)

</details>

### Sprint Planning

For Sprint 2 (09/28–10/11), the team committed to 20 newly pulled story points across 5 tasks alongside 33 spillover story points across 6 in-progress tasks carried over from Sprint 1, totaling 53 active story points. Core priorities for this sprint involve concluding outstanding foundational work—including tooling spikes for Bryce, Alex, and Yinlong, application framework scaffolding, global styling strategy evaluation, and the Admin UML component diagram—while kicking off front-end user experience and database architecture initiatives. Specifically, newly pulled efforts focus on implementing the public landing page, global navigation bar, and robust 404/403 error handlers across web views and APIs, while initiating database schema design for the Admin and Customer domains to collaborate toward a unified application data model.

### Daily Scrum #1

- **Bryce**: Created the customer database schema and drafted corresponding SQL generation commands. Next steps are reviewing Alex's schema PR to cross-check overlaps before pushing customer SQL files. No blockers.
- **Alex**: Drafted the Admin database schema and opened a pull request with SQL table definitions for team review. Next steps are incorporating team feedback on overlapping domain entities and finalizing the SQL files. Blocked waiting on PR reviews.
- **Yinlong**: Began reviewing JavaScript and relevant development tools for his tooling spike ticket. Next steps are continuing hands-on stack exploration to prepare for host feature work. No blockers.
- **John**: Finished scaffolding the frontend and backend services, implemented the global navigation bar, and completed 404/403 error handlers for web views and API endpoints. Next steps are completing the public landing page using the agreed-upon project title "BAYBbnb" and planning database migrations once schemas finalize. No blockers.

### Daily Scrum #2

- **Bryce**: Added the customer schema after reviewing Alex's admin schema. No blockers.
- **Alex**: Worked on the database schema that the admin components require. No blockers.
- **Yinlong**: Worked on viewing Alex's admin schema and finished studying the tools that the project is using.
- **John**: Completed the public landing page and added the wireframes into the repository. No blockers.

## Sprint #3 (10/12-10/25)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/4)

<details>
<summary>View Sprint #3 Burndown Chart</summary>

![Sprint 3 Burndown Chart](burndown-charts/sprint-3.png)

</details>

### Sprint Planning

For Sprint 3 (10/12–10/25), the team committed to 51 story points focused on core feature development across the Authentication, Customer, Host, and Admin domains. Priorities for this sprint include implementing user authentication via Google SSO, a unified post-login registration screen, and role-based access control middlewares. In parallel, customer feature efforts focus on building the rentals search page and listing details view, host efforts center on finalizing the host database schema and implementing the listing creation page, and admin efforts focus on delivering the admin analytics dashboard and approvals queue.

### Daily Scrum #1

- **Bryce**: Started working on the rentals page and still needs to merge in the customer schema pull request. No blockers.
- **Alex**: Has been working on other projects.
- **Yinlong**: Finished adding the host database schema and completed listing-related database functionalities by adding the listing availability table and multiple data validations for listings. Currently working on frontend code reviews. No blockers.
- **John**: Finished implementing login and signup functionalities. No blockers.

### Daily Scrum #2

- **Bryce**: Made limited progress on his ticket due to time spent on other projects, and will roll the ticket over into the next sprint. No blockers.
- **Alex**: Made progress on his ticket, but had limited availability and will need to roll the ticket over into the next sprint. No blockers.
- **Yinlong**: Implemented the frontend Create Listing page (without backend API data submission), including comprehensive field validation and Google Maps API address autocomplete. In the database, added an optional Amenities column to the listings table. No blockers.
- **John**: Focused on other projects this week and will work on infrastructure tickets next sprint. No blockers.

## Sprint #4 (10/26-11/08)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/5)

<details>
<summary>View Sprint #4 Burndown Chart</summary>

![Sprint 4 Burndown Chart](burndown-charts/sprint-4.png)

</details>

### Sprint Planning

For Sprint 4 (10/26–11/08), the team committed to 51 story points focused on deploying scalable cloud infrastructure, advancing core customer rental flows, and delivering administrative and host listing management capabilities. Alex and Bryce retained their in-progress feature commitments, with Alex continuing work on the Admin analytics dashboard and approvals queue, and Bryce advancing the Customer rentals search page and listing details view. In the Foundation and Cloud domain, John pulled in all cloud infrastructure initiatives—containerizing the local database with automated migrations and mock data seeding, provisioning a dedicated staging environment, and defining Infrastructure as Code (IaC) for an auto-scaled EC2 deployment behind an Application Load Balancer. For the Host domain, Yinlong focused on listing management workflows, kicking off full-stack integration with the newly created ticket to integrate the Create Listing page with backend database persistence and validation, followed by the Edit Listing page, establishing a streamlined team workflow of completing both frontend and backend functionality end-to-end for all subsequent feature tickets.

### Daily Scrum #1

- **Bryce**: Completed the rentals search page, including local mock data for functional verification. Next steps are opening the pull request for team review and beginning work on the listing details page. No blockers.
- **Alex**: Finished the admin dashboard ticket. Next steps are working on the Implement Admin Approvals Queue ticket to complete this week. No blockers.
- **Yinlong**: Finished implementing the backend API and tests for listing creation, along with a redirect target page post-submission. Next steps are continuing end-to-end integration for the create listing workflow. No blockers.
- **John**: Containerized the database and established automated application deployment to the staging environment. Next steps are provisioning the auto-scaled, load-balanced cloud infrastructure for the production environment. No blockers.

### Daily Scrum #2

- **Bryce**: Focused on other projects this week, and will work on the Implement Listing Details Page ticket next. No blockers.
- **Alex**: Nearly finished with the Implement Admin Approvals Queue ticket, with remaining work focused on testing. No blockers.
- **Yinlong**: Focused on other project commitments this week, and will work on the Implement Edit Listing Page ticket next. No blockers.
- **John**: Finished the production deployment configuration. No blockers.

## Sprint #5 (11/09-11/22)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/6)

<details>
<summary>View Sprint #5 Burndown Chart</summary>

![Sprint 5 Burndown Chart](burndown-charts/sprint-5.png)

</details>

### Sprint Planning

For Sprint 5 (11/09–11/22), the team committed to 47 story points across 10 tasks focused on completing core domain features, expanding customer booking and review capabilities, integrating interactive maps, and finalizing architectural documentation. Several feature commitments were carried over from Sprint 4: Alex continues refining the Admin Approvals Queue after initial testing surfaced issues requiring correction; Bryce continues work on the Customer Listing Details Page; and Yinlong carries forward host listing workflows to conclude full-stack integration for the Create Listing page before advancing the Edit Listing page. Newly pulled tasks center on rounding out the end-to-end user experience: Bryce pulled in the Customer Bookings page to allow guests to manage and cancel reservations, along with the Add Review functionality for completed stays. To assist Bryce and accelerate customer flow completion, John took ownership of integrating Google Maps address search autocomplete and dynamic pin rendering across both the rentals search results and listing details views. In parallel, John pulled in foundational and delivery tasks, including pruning boilerplate example endpoints, generating remaining UML deployment architecture diagrams with auto-scaling policies, drafting completed page wireframes, and orchestrating sprint ceremonies. Across planning discussions, the team aligned on targeting feature completion by the first week of Sprint 6, preserving the final sprint week for end-to-end integration testing, polish, and demo preparation.

### Daily Scrum #1

- **Bryce**: Completed the Implement Listing Details Page ticket. Next steps are beginning implementation on the Implement Customer Bookings Page ticket. No blockers.
- **Alex**: Continued work on the Implement Admin Approvals Queue ticket, focusing on fixing issues identified during initial testing. Next steps are finishing remaining test cases and finalizing the queue UI. No blockers.
- **Yinlong**: Spent time on external work commitments and other projects. Next steps are focusing on the Host Dashboard and completing the implementation before class tomorrow. No blockers.
- **John**: Integrated Google Maps address autocomplete and dynamic map rendering into the customer rentals page, removed boilerplate example code across frontend and backend, and added the deployment diagram to the documentation. Next steps are adding remaining wireframes into documentation and integrating Google Maps into the rental details page after its pull request is merged to main. No blockers.

### Daily Scrum #2

- **Bryce**: Focused on other project commitments this week. Next steps are continuing implementation on the Implement Customer Bookings Page and Implement Add Review Functionality tickets next sprint. No blockers.
- **Alex**: Continued working on the Implement Admin Approvals Queue ticket. Next steps are wrapping up remaining implementation and testing during Sprint 6. No blockers.
- **Yinlong**: Completed the Host Listing Details Page, Edit Listing Page, and Delete Listing API. Next steps are picking up the Host Dashboard and Analytics ticket in Sprint 6. No blockers.
- **John**: Added wireframes into the documentation and integrated Google Maps into the rental details page. Next steps are expanding documentation to include at least two wireframes per feature. No blockers.

## Sprint #6 (11/23-12/06)

[Sprint Board](https://github.com/users/ianbunag/projects/4/views/7)

<details>
<summary>View Sprint #6 Burndown Chart</summary>

![Sprint 6 Burndown Chart](burndown-charts/sprint-6.png)

</details>

### Sprint Planning

For Sprint 6 (11/23–12/06), the team committed to 55 story points across remaining feature deliverables, database seeding, comprehensive specification cross-checking, and final submission preparations. In the Admin domain, Alex and John aligned to close out remaining administrative capabilities: Alex will finalize testing on the Admin Approvals Queue, while collaborating with John to implement Admin Listings Management to enable platform-wide listing soft-deletions and moderation. John also took ownership of database seeding, populating the database with realistic mock listings, images, test user accounts, and availability data for seamless demonstration. For the Customer domain, with no remaining unassigned customer tickets in the product backlog, Bryce carries over and concludes the Customer Bookings page alongside the Add Review functionality to allow completed reservation reviews and rating aggregations. In the Host domain, Eric takes on the last major host feature—the Host Dashboard and Analytics view broken down by zip codes across 30, 60, and 90-day windows. Additionally, a newly created ticket was pulled into Sprint 6 to implement listing availability configuration within the add and edit listing pages, ensuring newly created properties can define active availability windows and appear in customer rental searches. Across the team, efforts during this final sprint focus on full-application familiarization, smoke testing all role-based user journeys against the official project specification, finalizing README documentation and architectural artifacts, and completing Sprint 6 wrap-up ceremonies in preparation for Demo Day.

### Daily Scrum #1

- **Bryce**: Completed the Implement Customer Bookings Page ticket and made strong progress on the Implement Add Review Functionality ticket, which is nearing completion. Next steps are finishing the Implement Add Review Functionality ticket and verifying customer workflows against the project specification. No blockers.
- **Alex**: Completed the Implement Admin Approvals Queue ticket. Next steps are cross-checking the repository and administrative features against the project specification in preparation for the final demo. No blockers.
- **Yinlong**: Busy with another project this week. Next steps are completing his remaining Host tickets—Implement Host Dashboard and Analytics and Implement listing availability configuration in add and edit listing page—during the remainder of Sprint 6. No blockers.
- **John**: Finished the required documentation, implemented the Admin Listings Management page, sourced mock images and addresses for seeding the database, and enabled the production environment. Next steps are completing the database seeding scripts, verifying that all required features are implemented against the project specification, and continuing to deploy features to production as they roll out. No blockers.

### Daily Scrum #2

- **Bryce**: Completed the Implement Add Review Functionality ticket and verified that all Customer functionalities are working as expected. Next steps are preparing for the final project demo and presentation. No blockers.
- **Alex**: Verified that all Admin functionalities are working as expected across the platform. Next steps are preparing for the final project demo and presentation. No blockers.
- **Yinlong**: Completed the Implement Host Dashboard and Analytics ticket and the Implement listing availability configuration in add and edit listing page ticket, and verified that all Host functionalities are working as expected. Next steps are preparing for the final project demo and presentation. No blockers.
- **John**: Completed the Seed Database ticket—populating the database with mock listings, test users, reviews, and availability data—and completed cross-checking the repository and deployed application against the project specification. Next steps are preparing for the final project demo and presentation. No blockers.
