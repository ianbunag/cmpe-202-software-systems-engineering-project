# Host Database Schema

This document defines the database model needed for host listing management while remaining compatible with customer bookings, admin approval, and Firebase-backed identity.

## Ownership and identity

- `app_user` is the shared identity table. Firebase authenticates the user; `user_type = 'host'` authorizes host operations.
- `listing.host_id` identifies the owning host through a foreign key to `app_user.user_id`.
- The host API must verify that the authenticated user has the `host` role and that `listing.host_id` matches the authenticated user's ID before reading, updating, or deleting a listing.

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

The SQL definitions live in `docs/database/`. They are schema documentation/manual setup scripts; the repository does not currently contain migrations or seed data.
