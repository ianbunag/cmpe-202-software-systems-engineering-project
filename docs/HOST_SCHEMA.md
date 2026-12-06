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

`is_available = false` represents a blocked interval. Frontend and backend reject overlapping windows of the same availability/block type on the same target day. An available window may overlap a blocked window, which the customer resolver subtracts. Adjacent windows and windows on different target days are allowed. These rules are application-level because a normal MySQL constraint cannot enforce interval overlap.

## Availability scheduling in create and edit forms

Both `/listings/new` and `/listings/:id/edit` include the shared **Booking availability** editor. Hosts can add/remove weekly windows and exact-date overrides, choose Available or Blocked, enter local start/end times, or select All day. Every night of a stay needs an available window. An override replaces the entire weekly schedule for its date; a date with only blocked rows is closed. An empty calendar intentionally closes the listing and displays a warning, even if admin approval has been granted.

Weekly windows support **multiple weekday checkboxes** sharing one time range and Available/Blocked setting. At least one weekday must be selected. The form expands the selection into the existing API's one-row-per-weekday representation; edit groups stored weekly rows with identical times and availability into one selection. Distinct time ranges, blocked versus available rows, and exact-date overrides stay separate. Limits and overlap validation apply to every selected weekday, and expanded backend field-error indexes map back to their grouped form window. No API or schema change is needed.

Schedules travel in the existing multipart `listing` JSON field, not as another multipart part or a column on `listing`:

```json
{
  "availability": [
    {
      "schedule_type": "weekly",
      "day_of_week": 1,
      "availability_date": null,
      "start_time": "09:00:00",
      "end_time": "17:00:00",
      "is_available": true
    }
  ]
}
```

- Up to 200 stored windows are accepted, counting each selected weekday separately. Weekly API targets use integer weekdays 0–6; date overrides use a real `YYYY-MM-DD` calendar date in MySQL's 1000–9999 year range. Only one target is permitted per API row. Booleans must be actual booleans. Window/listing IDs and other extra row fields are rejected; the service assigns the parent listing ID.
- `HH:mm` or `HH:mm:ss` inputs normalize to second-precision SQL times. Start must precede end on the same day; split overnight windows across days. All day stores `00:00:00` through `23:59:59`. Invalid times/dates, duplicate/overlapping windows of the same type, malformed arrays, and oversized schedules block submission and return indexed backend field errors on direct API requests.
- POST inserts property fields, photos, and schedule rows in one transaction; approval remains pending. PUT verifies ownership before upload processing and again under a listing-row lock, then atomically replaces submitted photos and calendar rows alongside property updates. A calendar/photo failure rolls back the whole save. The booking service locks the same listing row, serializing bookings with calendar changes. Confirmed bookings are never canceled or deleted by schedule edits.
- For compatibility, PUT without `availability` preserves existing rows. An explicit `availability: []` clears them. The current frontend always submits the entire calendar. An empty/omitted POST schedule remains closed, with an explicit frontend warning.
- Owner edit loading returns `availability` beside `listing` and `photos`, including formatted date strings and boolean flags. The frontend refuses to initialize an edit form if the calendar is missing, preventing a partial load from silently clearing saved windows. Existing second-precision times and historical date overrides are retained.
- Create as New Listing copies the edited calendar and photos into the new pending property; it never copies bookings or changes the original property/calendar. Customer search, detail availability, conflicts, and booking creation use the existing schedule resolver after approval.
- No dependency or schema migration is needed. Browser verification created test listing 11 with a weekly Monday window and a December 8, 2026 override, saved a block in Edit and verified that it closed the stay, then restored availability. RDS integration testing temporarily approved and booked the saved calendar, verified host guest details and preservation after calendar closure, and rolled those test mutations back. The test listing remains pending with two available windows and no persisted reservation.

## Host operation mapping

| Host operation | Tables and fields |
| --- | --- |
| Add listing | Insert `listing` with the authenticated host's `host_id`; insert availability and photos afterward in one transaction. |
| View own listings | Query `listing` by authenticated `host_id`, including removed rows for status/history. Detail/edit/photo reads still exclude removed rows. |
| Update listing | Update only the authenticated host's row; use `updated_at` for synchronization and audit-friendly UI behavior. |
| Remove listing | Set `deleted_on`, `deleted_by_role = 'host'`, and `updated_at`; preserve child/history records. Admin removal/rejection records `admin`. |
| Add/update booking times | Insert, update, or remove `listing_availability` rows. |
| Add/update photos | Insert or update `listing_photo` rows; deleting a listing cascades to its photos and availability rows. |

The canonical SQL definitions live in the raw-SQL Knex migrations in `backend/migrations/`, configured by `backend/knexfile.js`. Migration commands are documented in `AGENTS.md`; apply them only with explicit user instruction.

## Host dashboard and directory

The host-only `/host` dashboard and `/listings` directory use separate authenticated read endpoints. Every database query is scoped to `req.user.userId`; a client `host_id` filter is rejected. Responses are private/no-store, and booking DTOs expose only the relevant customer's name and email, never Firebase identifiers or unrelated customer accounts.

| API | Response and filters |
| --- | --- |
| `GET /host/listings` | `{success, listings}`: owned properties across all statuses, name/address, exact cents as a string, capacity, removal source, and last update. No query parameters. |
| `GET /host/analytics?days=30&zip_code=95112` | `{success, as_of, analytics}`: aggregate counts, occupied/reserved nights, current/upcoming counts, ZIP breakdown, and explicit date windows. |
| `GET /host/bookings?days=30&zip_code=95112` | `{success, as_of, bookings}`: current/upcoming stays with property status, customer name/email, dates, guests, and the stored booking cost. |

- Periods are exactly 30, 60, or 90 days (default 30). ZIP is optional and exactly five digits; stored ZIP+4 addresses group under their first five digits. Unsupported/repeated filters return 400.
- Today is the server's UTC calendar date. Check-out dates are exclusive. Current stays satisfy `check_in_date <= today < check_out_date`; upcoming check-ins occur strictly after today and before `today + days`.
- Occupied nights are clipped to `[today - days, today)`; reserved nights are clipped to `[today, today + days)`. For canceled bookings, occupied history stops on the cancellation date and reserved nights are zero, consistent with the existing analytics measurement helper.
- Both host and admin removals preserve outstanding bookings and reserved-night totals in host analytics. The admin dashboard's separate exclusion of removed-property reserved nights is unchanged. No deletion automatically cancels a booking.
- Listing status counts reflect current inventory, independent of the selected time period. ZIP filtering applies to all dashboard totals and booking lists. Each ZIP row includes approved/pending/removed inventory, current/upcoming reservations, and occupied/reserved nights.
- `/listings` provides name/address search, status filtering, and pagination. **Edit** goes to `/listings/:id`, whose owner action opens the edit form. **Remove** reuses the existing blocking confirmation dialog and owner-checked 204/403 DELETE contract; success refreshes the directory. Removed rows remain visible with disabled mutation actions.
- Status labels distinguish Pending admin approval, Approved, Removed by admin, Removed by you, and Removed — source unknown. Removed-property bookings display status without linking to an inaccessible details route.

### Removal-source migration

`20261205232459_add_listing_removal_source.js` adds nullable `listing.deleted_by_role ENUM('host', 'admin')`. Host deletion, admin removal, and admin rejection stamp the source atomically with deletion. Existing removed rows remain NULL; no historical actor is guessed. Rollback drops only this column.

**Applied on 2026-12-05 to the RDS database configured in `backend/.env`, after explicit user authorization.** Knex reports 11 completed migrations and none pending there; a read-only schema check confirmed the nullable enum column and NULL default. Other databases still need this migration before using the updated directory, guest feed, or removal operations; apply it only with authorization. Automated tests record its SQL against a stub and do not execute migrations on MySQL. Listing photo storage remains MySQL LONGBLOB.

### Earlier live lifecycle verification

On 2026-12-05, live browser testing against the local frontend/API and configured RDS verified pending creation, customer invisibility before approval, admin approval, customer booking with a configured schedule, host guest details/ZIP analytics, host and admin removal attribution, and preserved reservations after either removal. The user supplied the role-specific logins and final removal confirmations. Final service checks also confirmed removed listings are hidden from customer/host details and edit loading, while customer booking history remains accessible.

That first live test identified missing availability controls and used date-specific fixture rows on its two E2E properties to exercise booking/removal. The scheduling editor described above subsequently resolved that implementation gap. Approval still requires a configured, open calendar for customer bookings.

The test properties (IDs 9 and 10) are soft-deleted; test bookings 4 and 5 and their schedule records were retained to demonstrate the history/preservation contract. An unrelated admin review-queue query bug discovered during testing was fixed so the host name/email columns are selected correctly; its regression test compiles the real Knex query without connecting to MySQL.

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
- Updates preserve owner, approval/deletion state, and bookings. The submitted calendar replaces existing availability in the same transaction (legacy requests omitting it preserve existing rows). Saving an empty photo selection explicitly removes the photos, not the listing. The response is `{success: true, listingId}` and the browser returns to `/listings/:id`.
- **Create as New Listing** uses the existing `POST /host/listings` API with the current validated form entries/photos/calendar. It leaves the source unchanged, creates a new ID owned by the authenticated host with pending approval, and redirects to its details page. Bookings are never copied.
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
