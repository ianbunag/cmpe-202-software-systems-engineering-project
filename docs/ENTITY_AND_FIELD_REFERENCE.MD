# Entity and Field Reference

This section serves as a guide of the core entities and attributes derived from the project specifications to guide the design of the database schemas and Data Transfer Objects (DTOs).

## User
- ID
- Firebase UID
    Unique identity from Firebase Authentication
- Name
- Email
    Unique account email
- Type (customer, host, or admin)
- Created at

## Listing
- ID
    Sequential, Unique
- Name (Of this listing?)
    Text
- Description
    Text, long, 1000 characters+ 
- Address
  Address Table ID
- Contact info
  - Phone number 
    Text
  - Email (optional)
    Text
  - Mailing address (optional)
    Address Table ID
- Hours
  - Check-in hour 
    Time
  - Check-out hour
    Time
  - Operating hours (of the host)
    Time start
    Time end
- Photos
    Photo files
- Amenities
    Optional plain text stored in `listing.amenities` (TEXT)
- Cost
    Integer cents stored in `listing.cost_cents`; the form accepts USD per night
- Number of guests
    Max number of guests, booking should contain number included for that booking
- Approved on
    Timestamp or Null
- Deleted on (Soft delete property to maintain reference with other entities such as booking)
- Deleted by role (`host` or `admin`; nullable for removals made before tracking was introduced)
- Created at
- Updated at

## Address
- Street address
  Text
- City
  Text
- State
  Text
- Zip code
  Text
- Latitude (Google Maps integration data, to be determined)
- Longitude (Google Maps integration data, to be determined)
- Place ID (Google Maps integration data, to be determined)

### Derived fields
- Cost rating (Derived from cost)
- Available booking times (Resolved from the listing availability schedule and active bookings)
- Number of times booked (Derived from past bookings)

## Listing availability
- ID
- Listing
    Parent listing ID
- Schedule type
    Weekly default or date-specific override
- Day of week
    `0` through `6` for weekly schedules; Null for date overrides
- Availability date
    Specific calendar date for an override; Null for weekly schedules
- Start time
- End time
- Is available
    False represents a host-blocked interval
- Created at
- Updated at

## Listing photo
- ID
- Listing
- Original filename
- MIME type
- Photo data
- Display order
- Uploaded on
- Updated on

## Booking
- ID
    Unique, Random
- Check-in date
- Check-out date
- User
- Number of Guests
- Listing
- Cost
- Canceled on
