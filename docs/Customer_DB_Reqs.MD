# Database Requirements for Customer Component

Broad requirements include:

Users
- Customer role
- Firebase UID used to map Firebase Authentication users to app_user
- Email/password credentials are managed by Firebase Authentication, not stored in this database

Listings
- Search by date/time, number of guests, availability, City/State/Zip, and map location
- Only approved, non-deleted listings should be shown to customers
- Latitude/longitude and Place ID support Google Maps integration
- Listing details include photos, amenities, cost, reviews/ratings, and number of times booked today
- Maximum guest capacity is used to validate/search bookings

Bookings
- Maximum stay of 14 days
- Number of guests must be greater than zero and must not exceed the listing maximum
- Booking creation must re-check availability to prevent overlapping active bookings
- Canceled bookings remain stored using canceled_on
- created_on is used to derive the number of times booked today
- Availability is based on host-defined availability plus active bookings

Reviews
- Rating from 1 to 5
- Review text
- Associated with a listing and customer
- May optionally reference a booking

Amenities
- Listings can have multiple amenities
- Amenities are stored using amenity and listing_amenity

Derived values
- Cost rating from listing cost
- Available booking times from listing_availability and active booking rows
- Number of times booked from booking history
- Number of times booked today from booking.created_on
- Average rating and review count from review rows
- Distance from search location from listing latitude/longitude
