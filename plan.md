# Booking Calendar Check-In/Check-Out Logic Implementation Plan

## Overview

Implement a booking calendar system that supports distinct check-in and check-out dates with same-day turnover capability.

## Current Issues

### Frontend (BookingCalendar.jsx)

- Binary availability (booked/available) without check-in/check-out distinction
- Simple range validation without same-day turnover support
- No source tracking for different booking platforms

### Backend (server.js)

- Flat date arrays without context awareness
- No same-day turnover logic
- Mixed calendar sources without proper attribution

## Phase 1: Backend ✅ COMPLETED

### New API Endpoint: `/check-booking-availability`

Returns structured availability data with source tracking:

```javascript
{
  "checkInDates": ["2024-01-01", "2024-01-03"],
  "checkOutDates": ["2024-01-02", "2024-01-04"],
  "occupiedNights": ["2024-01-01"],
  "bookingPeriods": [{
    "checkIn": "2024-01-01",
    "checkOut": "2024-01-03",
    "guestName": "John Doe",
    "source": "google-calendar"
  }],
  "sources": {
    "googleCalendar": { "bookedDates": [...], "bookingPeriods": [...] },
    "icalSources": { "airbnb": { "bookedDates": [...] } }
  },
  "sameDayTurnoverOpportunities": ["2024-01-02"]
}
```

### Key Functions Implemented:

- `parseGoogleCalendarEvents()` - Convert events to booking periods
- `parseICalEvents()` - Parse iCal feeds with source tracking
- `combineBookingSources()` - Merge and deduplicate sources
- `calculateMultiSourceAvailability()` - Calculate check-in/check-out dates

## Phase 2: Frontend State Management 🚀 READY TO START

### New State Structure

Replace existing state with enhanced booking state:

```javascript
const [bookingState, setBookingState] = useState({
  mode: "selecting", // 'selecting', 'checkIn', 'checkOut', 'confirmed'
  checkInDate: null,
  checkOutDate: null,
  availableCheckInDates: [],
  availableCheckOutDates: [],
  occupiedNights: [],
  bookingPeriods: [],
  sourceBreakdown: {
    googleCalendar: { bookedDates: [], bookingPeriods: [] },
    icalSources: { airbnb: { bookedDates: [], bookingPeriods: [] } },
  },
  sameDayTurnoverOpportunities: [],
});
```

### Two-Phase Selection Process

1. **Check-In Selection**: User clicks available check-in date
2. **Check-Out Selection**: Calendar updates to show valid check-out dates
3. **Validation**: Ensure selected range doesn't conflict with existing bookings
4. **Confirmation**: Proceed to booking modal

### Visual Calendar Enhancement

New CSS Classes:

- `.check-in-available` - Dates available for check-in
- `.check-out-available` - Dates available for check-out
- `.occupied-night` - Nights that are occupied
- `.same-day-turnover` - Dates that allow same-day turnover
- `.source-google` - Visual indicator for Google Calendar bookings
- `.source-airbnb` - Visual indicator for Airbnb bookings

### Key Functions to Implement:

```javascript
// Calculate available check-in dates considering all sources
const calculateCheckInAvailability = (bookingPeriods, dateRange) => {
  // A date is available for check-in if:
  // 1. It's not an occupied night from ANY source
  // 2. It's not the start of an existing booking period from ANY source
  // 3. It's within booking bounds
  // 4. It allows same-day turnover where possible
};

// Calculate available check-out dates considering multi-source bookings
const calculateCheckOutAvailability = (selectedCheckIn, bookingPeriods) => {
  // A date is available for check-out if:
  // 1. It's after the selected check-in date
  // 2. It doesn't conflict with occupied nights from ANY source
  // 3. It allows same-day turnover between different sources
  // 4. It respects booking duration limits
};
```

## Phase 3: Advanced UI/UX & Same-Day Turnover

### Same-Day Turnover Logic

- **Cross-source turnover**: When user selects check-in date, calculate valid check-out dates considering all sources
- **Source-aware validation**: Allow check-out on dates where external bookings start (same-day turnover)
- **Conflict prevention**: Prevent check-out on dates that would conflict with occupied nights from any source
- **Visual indicators**: Show same-day turnover opportunities with source-specific styling

### Enhanced Status Messages

- "Select your check-in date"
- "Select your check-out date"
- "Same-day turnover available on [date] (Airbnb booking ends, Google Calendar booking starts)"
- "This check-out date conflicts with existing bookings from [source]"

## Implementation Priority

1. **Phase 2**: Frontend state management and basic two-phase selection
2. **Phase 3**: Advanced UI/UX with same-day turnover visualization
3. **Testing**: End-to-end user flow testing with real booking scenarios

## Success Criteria

- ✅ Backend API provides structured availability data with source tracking
- 🚧 Frontend implements two-phase selection (check-in → check-out)
- 🚧 Calendar shows different visual states for check-in/check-out availability
- 🚧 Same-day turnover works between different booking sources
- 🚧 User experience is intuitive and clear
