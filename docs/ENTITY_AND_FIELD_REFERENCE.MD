# Entity and Field Reference

This section serves as a guide of the core entities and attributes derived from the project specifications to guide the design of the database schemas and Data Transfer Objects (DTOs).

## User
- ID
- Name
- Type (customer, host, or admin)

## Listing
- ID
- Name
- Description
- Address
  - Street address
  - City
  - State
  - Zip code
  - Latitude (Google Maps integration data, to be determined)
  - Longitude (Google Maps integration data, to be determined)
  - Place ID (Google Maps integration data, to be determined)
- Contact info
- Hours
  - Check-in hour
  - Check-out hour
  - Operating hours (of the host)
- Photos
- Amenities
- Cost
- Number of guests
- Approved on
- Deleted on (Soft delete property to maintain reference with other entities such as booking)

### Derived fields
- Cost rating (Derived from cost)
- Available booking times (Derived from active bookings)
- Number of times booked (Derived from past bookings)

## Booking
- ID
- Check-in date
- Check-out date
- User
- Listing
- Cost
- Canceled on