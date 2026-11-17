# Host Database Schema

This document defines the database model needed for host listing management while remaining compatible with customer bookings, admin approval, and Firebase-backed identity.

## Ownership and identity

- `app_user` is the shared identity table. Firebase authenticates the user; `user_type = 'host'` authorizes host operations.
- `listing.host_id` identifies the owning host through a foreign key to `app_user.user_id`.
- Listing details and photos are readable by every authenticated host for non-deleted listings, including pending listings. The API derives `isOwner` from `listing.host_id` and the authenticated user's ID; the browser does not determine ownership from cached roles or submitted IDs.
- Edit loading, updates, and deletion verify both the host role and ownership on the backend. Read access for other hosts does not grant mutation permissions.

## Host-owned data

The host listing aggregate is composed of:

- `listing`: name, description, address, map coordinates, contact information, operating hours, cost, guest capacity, approval state, soft-deletion state, and timestamps.
- `listing_availability`: recurring weekly booking windows and date-specific availability overrides.
- `listing_photo`: uploaded photo bytes and display metadata.

The `listing` check-in/check-out and operating-hour fields describe the property's service rules. The `listing_availability` rows describe when the property may actually be booked; availability resolution must apply both sets of rules before exposing a slot to customers.

Bookings continue to reference `listing` and `app_user`. A listing is soft-deleted through `deleted_on` so historical bookings remain valid.

## Availability rules

`listing_availability` supports two schedule types:

- `weekly`: a default window for a weekday (`0` = Sunday through `6` = Saturday).
- `date_override`: a window for one exact calendar date. Override rows take precedence over the weekly schedule for that date.

`is_available = false` represents a blocked interval. Hosts and the availability service should reject overlapping windows for the same listing and schedule scope; that rule is application-level because a normal MySQL constraint cannot enforce interval overlap.

## Host operation mapping

| Host operation | Tables and fields |
| --- | --- |
| Add listing | Insert `listing` with the authenticated host's `host_id`; insert availability and photos afterward in one transaction. |
| View own listings | Query `listing` by `host_id` and `deleted_on IS NULL`. |
| Update listing | Update only the authenticated host's row; use `updated_at` for synchronization and audit-friendly UI behavior. |
| Remove listing | Set `deleted_on`; do not physically delete the listing because bookings reference it. |
| Add/update booking times | Insert, update, or remove `listing_availability` rows. |
| Add/update photos | Insert or update `listing_photo` rows; deleting a listing cascades to its photos and availability rows. |

The canonical SQL definitions live in the raw-SQL Knex migrations in `backend/migrations/`, configured by `backend/knexfile.js`. Migration commands are documented in `AGENTS.md`; apply them only with explicit user instruction.

## New listing form and schema compatibility

The host-only `/listings/new` page collects and validates the following data. Its **Submit** button is enabled only when frontend validation passes and no submission is in progress. It posts the listing and photo files to `POST /host/listings` using the authenticated `apiFetch` helper, and redirects to `/listings/:id` after a successful creation response. The detail route displays the property using the shared customer-detail presentation with host-specific ownership and actions, described below. On failure the form retains its values and displays an error so the host can correct or retry it.

| Form input | Database mapping and validation |
| --- | --- |
| Property name | `listing.name`: required, up to 200 characters. |
| Description | `listing.description`: required, up to 65,535 UTF-8 bytes (`TEXT`). |
| Amenities | `listing.amenities`: optional plain text, up to 65,535 UTF-8 bytes. |
| Cost per night (USD) | Decimal input converts exactly to non-negative integer `cost_cents`; amounts must be representable as safe JSON integers. |
| Maximum guests | `listing.max_guests`: positive integer within MySQL `INT UNSIGNED`. |
| Contact phone / email | `phone_number` is required, up to 30 characters and 7–15 digits; `email` is optional, validly formatted and up to 255 characters. |
| Operating hours | Nullable `operating_hours_start` / `operating_hours_end`; both must be provided together with start before end. |
| Check-in / check-out | Required `check_in_time` / `check_out_time`; local `HH:mm` inputs become SQL `HH:mm:ss`. No same-day ordering is imposed between check-in and check-out. |
| Street / city / state / ZIP | Required `street_address` / `city` / `state` / `zip_code`, limited to 250 / 100 / 100 / 20 characters. The form currently accepts US ZIP and ZIP+4 codes. |
| Google location metadata | Nullable `latitude`, `longitude` and `place_id`; coordinate bounds are checked and values rounded to six decimal places for `DECIMAL(9,6)`. Place ID is limited to 255 characters. |
| Photos | Optional files for child `listing_photo` rows; JPEG, PNG, or WebP, at most 10 files and 5 MB each. Filename is limited to 255 characters. The server checks file signatures against MIME types and writes binary bytes to `photo_data` with `original_filename`, `mime_type`, and positive `display_order`. No photo URL is stored in a BLOB field. |

`listing.amenities` is included in `backend/migrations/20261031030412_create_listing_table.js`. This submission feature requires no new migration and does not run migrations automatically.

Google address search is optional: configure `VITE_GOOGLE_MAPS_API_KEY` with Maps JavaScript API and Places API (New) enabled, then restart the frontend. The street-address input uses the [Google Autocomplete Data API](https://developers.google.com/maps/documentation/javascript/place-autocomplete-data) with a MUI suggestion dropdown. Google script loading and suggestion requests start only after **1,000 milliseconds without input changes**. Every edit resets the timer, clearing the input cancels it, and stale responses cannot overwrite more recent input. Session tokens are reused for suggestions until a selection, then renewed for the next search. Selecting a suggestion fetches its address components, city, state, ZIP, coordinates, and Place ID and fills the corresponding fields. Place details are fetched only on explicit selection, not while typing. Manual entry works without a key and if address search fails. Manually editing any address field clears stale map metadata. Both modern `Place` and legacy `PlaceResult` address shapes are supported by the address adapter.

## Listing creation API

`POST /host/listings` requires a Firebase bearer token for a registered host. It accepts `multipart/form-data` containing one `listing` text field with a JSON object and zero to ten `photos` file fields. `listing` uses the database column names above, including integer `cost_cents`, integer `max_guests`, nullable optional values, and SQL local time strings. The browser supplies the multipart boundary automatically; callers should not override `Content-Type` when passing a `FormData` body.

The route authenticates before processing uploads, independently validates all listing data, and whitelists writable fields. It derives `host_id` from `req.user.userId`; client-supplied ownership, approval, deletion, and timestamp fields cannot override server values. New listings have `approved_on = NULL` and `deleted_on = NULL`. The listing and every photo are inserted using one [Knex transaction](https://knexjs.org/guide/transactions.html), so a photo insert failure also rolls back the listing. Uploads use [Multer memory storage](https://expressjs.com/en/resources/middleware/multer.html), with per-file, file-count, field-count, and JSON field-size limits; temporary photo files are not written to disk.

- `201`: `{ "success": true, "listingId": "123" }` after the transaction commits.
- `400`: invalid fields, malformed multipart input, unsupported photo contents, or excess files; validation responses include an `errors` map keyed by input/database field.
- `401` / `403`: missing or invalid identity / insufficient host permissions.
- `413`: oversized photo or listing JSON field.
- `415`: request content type is not multipart.
- `500`: creation failed; no database statement or private connection details are returned to the client.

Backend tests exercise the real HTTP/multipart route with an in-memory transaction stub, including the frontend's actual serialization, uploads at the size/count limits, auth rejection, and failure rollback behavior. They do not apply migrations or write to a live MySQL database.

## Host listing details

- `GET /host/listings/:listingId` returns `{success: true, listing}` for any non-deleted listing to an authenticated host. Pending listings are included so a new listing can be viewed immediately after creation. The response shares the customer property shape and adds server-derived `isOwner` plus weekly/date-specific `availability` rows. BLOB data and owner account information are not included in this JSON response.
- `GET /host/listings/:listingId/photos/:photoId` serves the corresponding non-deleted listing's JPEG/PNG/WebP BLOB. Both read endpoints require host authentication, validate unsigned bigint IDs, hide missing/deleted records with 404, and use private/no-store caching. Photo responses also use `nosniff`. Customer endpoint visibility/role rules remain unchanged.
- `/listings/:id` shows a prominent "You own this listing" or "You are viewing someone else's listing" message. The gallery, property description, amenities, location/map, contact details, hours, and review placeholders reuse the customer detail presentation. Host booking-time display lists configured recurring/date-specific windows and blocked intervals, not guaranteed bookable slots for a stay.
- Owners see blue **Edit Listing** and red **Delete Listing** buttons directly below the photos. Edit navigates to the owner-only `/listings/:id/edit` form described below. Delete opens a blocking confirmation dialog and uses the owner-checked deletion endpoint described below.
- Other hosts see a green **Login as Guest to Book** button below the photos. It awaits the existing logout operation, then replaces the route with `/login`; it does not change the account's role or create a booking.
- No schema migration is required for these read-only details endpoints. Backend tests cover ownership, pending/deleted visibility, private photo access, invalid IDs, authentication, and safe errors; frontend tests cover fetch states, schedule formatting, and logout/navigation order.

## Owner-only editing and forbidden access

- `/listings/:id/edit` uses the same `ListingForm` as create, with all current form fields prefilled, including Google Place ID/coordinates, exact cost cents, nullable fields, local times, and existing photo files. Existing photo metadata comes from `GET /host/listings/:id/edit`, which returns 403 for another host and 404 for missing/deleted listings. The owner check runs before photo metadata is returned.
- The browser downloads the existing photos through authenticated host photo endpoints and populates the existing cumulative preview/removal control. A failed photo download blocks form loading instead of silently dropping images during save. Time values with nonzero seconds are retained; edit time inputs support second precision.
- **Edit Listing** sends `PUT /host/listings/:id` as multipart, using the same listing JSON/file contract, validation, and upload limits as create. Ownership is checked before buffering uploads, and checked again using a row lock inside the update transaction. Only validated, whitelisted listing columns are updated; the selected photo collection replaces existing photos atomically. A failed photo insert rolls back both field changes and photo deletion. `updated_at` is refreshed even for photo-only edits.
- Updates preserve owner, approval/deletion state, availability rows, and bookings. Saving an empty photo selection explicitly removes the photos, not the listing. The response is `{success: true, listingId}` and the browser returns to `/listings/:id`.
- **Create as New Listing** uses the existing `POST /host/listings` API with the current validated form entries/photos. It leaves the source unchanged, creates a new ID owned by the authenticated host with pending approval, and redirects to its details page. It does not copy bookings or availability schedules, which are not fields in this form.
- **Cancel Edit** navigates to the source listing details without sending a mutation. Both save buttons are disabled until validation passes and while a save is pending. Failed saves retain form entries and show errors.
- The only forbidden-page URL is `/listings/error` (not `/listing/error`). It is public so redirects cannot loop, displays a large 403 code and "Forbidden access to host specific page" heading, and has a **Return to Homepage** link to `/`. It shares `components/status-page.jsx` with the 404 page for matching centered layout, typography, responsive spacing, and button styling. Its outlined **Go Back** button navigates to the previous browser-history entry.
- Client route guards redirect non-host roles, including signed-out users, from host dashboard/list/listing detail/create/edit pages to `/listings/error`. Server 401/403 responses while loading or saving host forms also lead there. Other hosts may still read listing details but get a real API 403 if they attempt owner-only edit loading or updates.
- This is a declarative SPA: the forbidden view is rendered through client navigation; it does not change the HTTP status of the originally served static HTML document. Backend role/ownership checks enforce actual HTTP error statuses independently (403 for disallowed roles/owners, normally 401 for missing/invalid authentication). Deletion explicitly returns 403 for every failure, including missing/invalid authentication.
- No migrations are needed or run. Tests exercise owner prefill, direct unauthorized updates, protected-field whitelisting, multipart serialization, photo rollback/retention, copy isolation, exact cost/time conversion, and failed photo-loading behavior with in-memory data rather than a live database.

## Confirmed listing deletion

- The owner's **Delete Listing** action opens a centered MUI Dialog with the exact warning "Deletion of Listing cannot be Recovered, Are you sure?", a red **Yes, Delete** button, and a grey **Cancel** button. The modal backdrop blocks navigation/page clicks, traps keyboard focus, and hides the background from assistive technology. Cancel, clicking outside, or Escape closes it without a request. Cancel receives initial focus.
- Only **Yes, Delete** starts a request. During the request both dialog buttons are disabled, dismissal is blocked, and an immediate ref guard prevents duplicate submissions. The modal remains blocking until navigation.
- `DELETE /host/listings/:listingId` requires a registered host and derives ownership from the verified session, never request body fields. The service executes one atomic update constrained by listing ID, current host ID, and `deleted_on IS NULL`, setting `deleted_on` and `updated_at` to database time.
- This follows the existing soft-delete model: listings become inaccessible to active host/customer reads, including photos/edit loading, but historical bookings, photo BLOBs, and availability rows are preserved. There is no user-facing restore flow. No physical listing or history deletion is performed.
- Exactly one affected row returns **204 No Content**, with no JSON body. Invalid IDs, non-owners, missing/already-deleted rows, invalid/missing sessions, and database failures return **403**, without private database error details. Other host endpoint authentication behavior is unchanged.
- The frontend awaits the DELETE response: only status 204 redirects to `/listings`; any failure/unexpected status/network error redirects to `/listings/error`. A 204 body is not parsed, and requests are not automatically retried.
- Tests cover the atomic owner condition, preserved history and hidden deleted rows, repeat/concurrent requests, forged ownership, invalid roles/IDs/sessions, storage failures, and frontend request/navigation behavior. Browser checks use fictional data to verify focus trapping, colors, cancel/backdrop behavior (including a click over the background Logout control), pending lock, and both redirects. No live listings are deleted during verification and no migration is required.
