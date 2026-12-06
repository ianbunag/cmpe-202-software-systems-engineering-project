# UI Wireframes & Features

This document tracks UI wireframes and key features for each screen.

---

## Landing Page

![Landing Page](wireframes/landing-page.png)

### Key Features

- **Hero Presentation and Role Adaptation**: Welcoming showcase with a dynamic action button that prompts guests to browse rentals, guides active hosts and admins to their dashboard, or directs new visitors to sign in.
- **Audience Highlights**:
  - **Guests**: Overview of searching stays up to 14 days, exploring rentals on an interactive map, reading verified reviews, and reserving properties.
  - **Hosts**: Overview of listing homes, uploading photos, establishing booking availability calendars, and tracking 30, 60, and 90-day rental analytics by zip code.
  - **Platform Standards**: Overview of mandatory administrative review and property verification before rentals appear on the platform.

---

## Sign In Page

![Sign in page](wireframes/sign-in-page.png)

### Key Features

- **Authentication Options**:
  - Google Single Sign-On for one-click access with an existing Google account.
  - Email and password sign-in for standard credentials.
- **Role-Based Workspace Access**:
  - Direct routing for customers to rental searches, hosts to property management, and administrators to the approval portal upon signing in.
  - Automatic onboarding prompt for first-time visitors who have not yet set up an account profile.

---

## Unified Registration Page

![Sign up page](wireframes/sign-up-page.png)

### Key Features

- **Profile Onboarding**: Initial profile setup for new members to confirm their name and establish account preferences.
- **Role Selection**: Interactive choice between registering as a Customer to search and book vacation rentals or as a Host to list and manage rental properties.

---

## Customer Vacation Rentals Page

![Customer Rentals Page](wireframes/customer-rentals.png)

### Key Features

- **Rental Search and Filtering**:
  - Trip calendar for check-in dates and stay duration from 1 to 14 nights.
  - Preferred check-in arrival time selection.
  - Guest party size selection up to 50 travelers.
  - Destination search by address, city, state, or postal code with location auto-complete.
  - Immediate availability filter to display only properties ready for reservation.
- **Property Listings**:
  - Photo gallery with thumbnail browsing for each rental.
  - Property details including nightly price, calculated total stay cost, amenities, maximum guests, average star rating, review count, and popularity based on recent bookings.
  - Host contact details, operating hours, and arrival windows for check-in and check-out.
  - Direct booking reservation button.
- **Interactive Map View**:
  - Side-by-side interactive map displaying rental locations with clickable geographic pins.
  - Two-way interaction between property cards and map pins where selecting a property highlights its map location and selecting a pin displays property details.

---

## Customer Rental Details Page

![Customer Rental Details Page](wireframes/customer-rental-details.png)

### Key Features

- **Property Overview and Visual Highlights**:
  - Title and complete street address display.
  - Summary badges showing price tier ratings, average star score, total review counts, recent booking popularity, and maximum guest capacity.
  - Interactive photo gallery featuring a primary showcase viewport with a thumbnail carousel to inspect all uploaded images.
- **Stay Reservation Panel**:
  - Transparent pricing breakdown displaying both the nightly price and the total cost computed for the chosen stay duration.
  - Reservation summary outlining the arrival date, departure date, total nights, and number of guests carried over from search preferences.
  - Contextual booking action that invites guests to pick travel dates, provides a booking reservation action when the home is available, or clearly displays unavailable indicators if dates conflict or party size exceeds capacity.
- **Detailed Specifications and Amenities**:
  - Comprehensive property description outlining accommodation highlights and house guidelines.
  - Dedicated amenities list detailing included facilities such as internet, kitchen amenities, and parking.
- **Dedicated Interactive Location Map**:
  - Embedded Google Map view focused directly on the property address with an accurate geographic pin.
- **Host Information and Operating Hours**:
  - Host contact details including primary telephone and direct email address.
  - Daily schedule displaying standard check-in hour, departure check-out hour, and host availability hours.
  - Arrival day booking slots detailing permissible check-in arrival windows on the reservation date.
- **Guest Ratings and Reviews**:
  - Aggregate rating overview summarizing the community review score and total feedback volume, updated dynamically as verified guests submit ratings and written reviews.
  - Chronological list of recent guest reviews (up to 50 newest entries) displaying each reviewer's first name, star rating, review date, and written feedback while keeping full guest names and emails private.
- **Search Continuity Navigation**:
  - Quick return action allowing travelers to return directly to their active search results with all dates, party sizes, and location filters preserved.

---

## Customer Bookings Page

### Key Features

- **Grouped Reservation Timeline**:
  - Organizes a traveler's bookings into **Upcoming stays** (including active in-progress stays, sorted soonest check-in first), **Past stays** (newest first), and **Canceled bookings** (newest first), with an empty-state link back to rental search.
- **Stay Details & Pricing Summary**:
  - Each booking card shows the property name, city and state, check-in and check-out dates, total nights, guest count, total stay cost, status badge, and cancellation date when canceled.
- **Delisted Property Continuity**:
  - Links directly to the rental details page while the property remains active, and gracefully preserves reservation history with a `No longer listed` indicator if a listing was later removed.
- **Confirmed Booking Cancellation**:
  - Displays a `Cancel booking` action exclusively for upcoming stays that have not yet started, opening a confirmation dialog before sending the cancellation and refreshing the booking list from the server.
- **Post-Stay Review Submission**:
  - Displays a **Write a review** action on completed stays for active listings that have not yet been reviewed, opening a review modal with a 1–5 star rating selector, written comment input (up to 2,000 characters), and a notice that posted reviews cannot be edited.
  - Enforces one review per reservation, displays the posted star rating and comment inline on the booking card, and updates the property's aggregate rating and review count on search cards and listing details.

---

## Host New Listing Page

![Host New Listing Page](wireframes/host-new-listing.png)

### Key Features

- **Property Details**: Listing title, comprehensive description, amenities highlights, nightly rate in US dollars, and maximum guest capacity.
- **Photo Gallery Upload**: Multi-photo uploader supporting up to 10 photos with preview thumbnails and photo removal before submission.
- **Location and Address Resolution**: Location lookup resolving street, city, state, postal code, and geographic map coordinates.
- **Host Contact Information**: Primary host phone number and optional contact email address for guest communication.
- **Operating Hours and Arrival Windows**: Optional daily host operating schedule alongside mandatory check-in and check-out arrival times.
- **Availability Schedule Configuration**: Add weekly or date-specific Available/Blocked windows with start/end times or All day. Weekly windows support multiple weekday checkboxes sharing the same hours. Frontend/backend validation prevents overlapping windows of the same type and invalid targets/times. Empty calendars remain closed with a warning. Schedules save atomically with the property and photos so the configured property can be booked once approved.

---

## Host Listings Page

![Host Listings Page](wireframes/host-listings-page.png)

### Key Features

- **Host Property Directory & Navigation**:
  - Displays all properties owned by the authenticated host (ordered by most recently updated), with quick header links to **Dashboard** and **New Listing**.
  - Each card shows the property name, color-coded status badge, full address, exact nightly rate, maximum guest capacity, and last updated timestamp.
- **Search, Status Filtering & Pagination**:
  - Filters properties in real time by name or address (street, city, state, ZIP code) and by status (`All statuses`, `Approved`, `Pending admin approval`, `Removed`), with live matching counts, distinct empty states, and 10-per-page pagination.
- **Status & Removal Attribution**:
  - Clearly distinguishes `Approved`, `Pending admin approval`, and removed properties (`Removed by you`, `Removed by admin`, or `Removed — source unknown` for historical records).
- **Quick Listing Actions**:
  - Provides **Edit** (opening the listing details view) and **Remove** actions per active or pending property.
  - Clicking **Remove** opens a blocking confirmation dialog that soft-deletes the property, shows a confirmation banner noting existing bookings are preserved, and refreshes the directory.
  - Removed properties remain visible in the directory with both **Edit** and **Remove** disabled.

---

## Host Dashboard Page

### Key Features

- **Header Navigation & Scope Controls**:
  - Includes quick navigation buttons to **Manage Listings** and **New Listing**.
  - Filters analytics and bookings across `30`, `60`, and `90`-day windows and by an optional 5-digit ZIP code, displaying a scope summary with the exact UTC reference date and occupied/reserved night ranges.
- **Portfolio Summary Cards & ZIP Breakdown**:
  - Displays eight summary cards scoped to the authenticated host's properties: total listings, approved, pending approval, removed, occupied nights, reserved nights, current stays, and upcoming bookings.
  - Breaks down all listing counts, active stay counts, and occupied/reserved nights per 5-digit ZIP code in a structured table.
- **Current Stays & Upcoming Bookings Feed**:
  - Presents separate paginated tables (10 per page) for **Current stays** and **Upcoming bookings** within the selected horizon, showing property name, ZIP code, listing status and removal attribution, guest name and email, stay dates, guest count, and exact booking total.
  - Excludes canceled bookings from the active feeds while continuing to display and count existing reservations for removed properties (linking to property details only while not removed).

---

## Host Listing Details Page

### Key Features

- **Ownership-Aware Property Preview**:
  - Displays any non-deleted listing (including pending submissions) to authenticated hosts with an explicit ownership banner (`You own this listing` vs. `You are viewing someone else's listing`), photo gallery, description, amenities, map location, contact info, hours, and configured availability windows.
- **Owner Moderation Actions**:
  - Property owners see **Edit Listing** (opening the edit form) and **Delete Listing** (opening a blocking confirmation modal that soft-deletes the listing while preserving booking history).
- **Non-Owner Guest Switch**:
  - Hosts viewing another host's property see a **Login as Guest to Book** action that signs out and routes to the sign-in page instead of exposing edit or delete controls.

---

## Host Edit Listing Page

### Key Features

- **Owner-Only Prefill & Photo Integrity**:
  - Verifies listing ownership before loading existing fields (including exact pricing, second-precision times, and map coordinates) and downloads all stored photos before enabling edits so a failed image fetch never silently drops photos on save.
- **Update, Copy, or Cancel**:
  - **Edit Listing** atomically updates whitelisted property fields and replaces photos/calendar while preserving ownership, approval status, and confirmed bookings, then returns to the listing details page.
  - **Create as New Listing** copies the edited fields, photos, and calendar into a separate pending listing without altering the original or copying bookings, and **Cancel Edit** returns directly to the listing details page.
- **Availability Schedule Editing**:
  - Prefill and edit recurring weekly/date-specific Available and Blocked windows alongside property details/photos. Matching weekly rows regroup into one window with multiple weekdays selected. Date overrides replace the weekly day; blocks subtract from open windows. Explicitly clearing all rows closes the calendar without canceling reservations.

---

## Admin Dashboard Page

![Admin Dashboard](wireframes/admin-dashboard.png)

### Key Features

- **Analytics Timeframe and Regional Filtering**:
  - Time window toggles to analyze performance across 30, 60, or 90-day intervals.
  - Postal code filter to examine localized booking trends or view platform-wide aggregates.
  - Host selector to isolate metrics for a single host or observe all host accounts together.
- **Platform Performance Summaries**:
  - Total property volume detailing approved active rentals alongside removed listings.
  - Pending approval count indicating newly submitted rentals awaiting review.
  - Occupied nights completed throughout the preceding time window.
  - Reserved nights scheduled across the upcoming time window.
- **Listing Metrics and Cancellation Audit Table**:
  - Detailed listing breakdown displaying property name, host name, postal code, approval status, occupied nights, reserved nights, and stay cancellation history.
  - Sortable column headers allowing administrators to order listings by name, host, postal code, occupied nights, upcoming reservations, or cancellation frequency.

---

## Admin Listing Management Page

![Admin Listing Management](wireframes/admin-listing-management.png)

### Key Features

- **Platform-Wide Listing Directory & Summary**:
  - Displays all submitted property listings across every host and lifecycle state, along with total and per-status counts (approved, pending, and removed).
- **Status Filtering & Search**:
  - Interactive status filter chips (`All`, `Approved`, `Pending`, `Removed`) with live counts to narrow the directory by moderation state.
  - Instant search bar filtering listings by property name, street address, city, state, postal code, or host name and email.
- **Listing Cards & Metadata Overview**:
  - Each card presents the property name, status badge, full street address, and a six-column summary showing host name, contact phone, check-in/check-out hours, nightly rate, guest capacity, and creation date.
- **Detailed Inspection Modal**:
  - Selecting a listing title or `Details` opens an inspection modal featuring an authenticated photo gallery, host contact details, operating hours, lifecycle timestamps, property description, and amenities.
- **Confirmed Listing Removal**:
  - Administrators can remove listings through a confirmation dialog (`Remove`), immediately hiding the property from customer discovery and host editing while preserving existing bookings and historical analytics.

---

## Admin Listing Approvals Page

### Key Features

- **FIFO Pending Review Queue**:
  - Displays newly submitted, unapproved, and non-deleted listings ordered oldest-first along with a live queue summary count and an empty-state confirmation when all submissions have been reviewed.
- **Listing Preview & Photo Carousel**:
  - Each queue card pairs a multi-photo carousel (fetched through authenticated admin photo endpoints) with the property title, street address, nightly rate, maximum guest capacity, and submission date.
- **Host & Stay Details**:
  - Presents the full property description, optional amenities, host name and email, listing contact phone/email, and check-in, check-out, and host operating hours.
- **Approve & Confirmed Reject Workflow**:
  - Administrators can publish a pending listing immediately via `Approve`, or reject it via `Reject` with a confirmation dialog that permanently removes it from the queue without exposing it to customers.
  - Gracefully handles concurrent reviews by another administrator by syncing the queue with an informational notice.
