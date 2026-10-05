# Entity and Field Reference

This section serves as a guide of the core entities and attributes derived from the project specifications to guide the design of the database schemas and Data Transfer Objects (DTOs).

## User
- ID
- Name
- Type (customer, host, or admin)
- Created on
    Timestamp


## Listing
- ID
    Sequential, Unique
- Host
    User ID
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
    - Available booking times
        Time/date ranges when the listing can be booked
- Photos
    Photo files
- Amenities
    Maybe we have a list, and this is flags? Simplest is just text
- Cost
    Decimal
- Number of guests
    Max number of guests, booking should contain number included for that booking
- Approved on
    Timestamp or Null
- Deleted on
    Timestamp or Null
    Soft delete property to maintain reference with other entities such as booking


## Address
- Street address
    Text
- City
    Text
- State
    Text
- Zip code
    Text
- Latitude
    Google Maps integration data, to be determined
- Longitude
    Google Maps integration data, to be determined
- Place ID
    Google Maps integration data, to be determined


### Derived fields
- Cost rating
    Derived from cost
- Availability
    Derived from available booking times and active bookings
- Number of times booked
    Derived from past bookings
- Number of times booked today
    Derived from bookings created during the current day
- Average rating
    Derived from reviews
- Number of reviews
    Derived from reviews
- Duration
    Derived from check-in and check-out date
    Maximum stay is 14 days
- Total booking cost
    Derived from listing cost and duration
- Distance from search location
    Derived from listing latitude/longitude and searched or current location


## Booking
- ID
    Unique, Random
- Check-in date
- Check-in time
- Check-out date
- Check-out time
- User
    Customer User ID
- Number of Guests
- Listing
    Listing ID
- Cost
    Total booking cost
- Status
    Confirmed, Canceled, or Completed
- Created on
    Timestamp
- Canceled on
    Timestamp or Null

Booking constraints:
- Maximum stay is 14 days
- Number of guests cannot exceed the listing's maximum number of guests
- Booking dates cannot overlap with another active booking for the same listing


## Review
- ID
    Unique
- User
    Customer User ID
- Listing
    Listing ID
- Booking
    Booking ID
- Rating
    Integer, 1-5
- Comment
    Text
- Created on
    Timestamp