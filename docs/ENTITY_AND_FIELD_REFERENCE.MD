# Entity and Field Reference

This section serves as a guide of the core entities and attributes derived from the project specifications to guide the design of the database schemas and Data Transfer Objects (DTOs).

## User
- ID
- Name
- Type (customer, host, or admin)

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
    Maybe we have a list, and this is flags? Simplest is just text
- Cost
    Text
- Number of guests
    Max number of guests, booking should contain number included for that booking
- Approved on
    Timestamp or Null
- Deleted on (Soft delete property to maintain reference with other entities such as booking)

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
- Available booking times (Derived from active bookings)
- Number of times booked (Derived from past bookings)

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
