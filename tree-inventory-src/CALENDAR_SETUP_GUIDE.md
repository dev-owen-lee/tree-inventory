# Calendar Setup Guide - Option 1 (Simple)

## What You Need to Do

### 1. Update Your .env File

Add these environment variables to your `.env` file:

```env
# Google Calendar Configuration
REACT_APP_DOME_CALENDAR_ID=your-dome-calendar-id@group.calendar.google.com
REACT_APP_YURT_CALENDAR_ID=your-yurt-calendar-id@group.calendar.google.com
REACT_APP_CALENDAR_ID=your-default-calendar-id@group.calendar.google.com

# Airbnb export URLs (Availability → Export calendar on each listing)
REACT_APP_DOME_AIRBNB_ICAL_URL=https://www.airbnb.ca/calendar/ical/LISTING_ID.ics?s=SECRET
REACT_APP_YURT_AIRBNB_ICAL_URL=https://www.airbnb.ca/calendar/ical/LISTING_ID.ics?s=SECRET
```

### 2. How to Get Calendar IDs

For each client calendar:

1. **Client goes to Google Calendar**
2. **Client finds their calendar** (or creates a new one)
3. **Client shares the calendar** with your service account email: `maple-grove-test@maplegrove-407411.iam.gserviceaccount.com`
4. **Client gives "Make changes to events" permission**
5. **Client gets the Calendar ID** from calendar settings → "Integrate calendar"
6. **You add the Calendar ID to your .env file**

### 3. How It Works Now

- **Dome bookings** → Go to `REACT_APP_DOME_CALENDAR_ID` calendar
- **Yurt bookings** → Go to `REACT_APP_YURT_CALENDAR_ID` calendar
- **Any other bookings** → Go to `REACT_APP_CALENDAR_ID` calendar (fallback)

### 4. Testing

1. **Test Dome Calendar**: Visit the Dome section and try booking a date
2. **Test Yurt Calendar**: Visit the Yurt section and try booking a date
3. **Check Calendars**: Verify bookings appear in the correct client calendars

## What Changed in the Code

### Frontend Changes Made:

- `Services.js`: Updated to pass specific calendar IDs for Dome and Yurt
- `BookingCalendar.jsx`: Updated to reload when calendar ID changes

### Backend Changes:

- **None needed!** Your existing code already supports different calendar IDs

## Example .env File

```env
REACT_APP_DOME_CALENDAR_ID=client1-dome@group.calendar.google.com
REACT_APP_YURT_CALENDAR_ID=client2-yurt@group.calendar.google.com
REACT_APP_CALENDAR_ID=default@group.calendar.google.com
REACT_APP_BACKEND_URL=http://localhost:8080
```

## Troubleshooting

### "Calendar not found" Error

- Verify the calendar ID is correct
- Ensure the client shared the calendar with `maple-grove-test@maplegrove-407411.iam.gserviceaccount.com`
- Check that the service account has "Make changes to events" permission

### Bookings Not Appearing

- Check the calendar ID in your .env file
- Verify the client can see the calendar
- Test with the `/api/test-calendar` endpoint to see available calendars

## Adding More Properties

To add more properties with their own calendars:

1. **Add calendar ID to .env**:

   ```env
   REACT_APP_CABIN_CALENDAR_ID=cabin-calendar@group.calendar.google.com
   ```

2. **Update Services.js**:
   ```javascript
   calendarProps: { propertyType: "Cabin", calendarId: process.env.REACT_APP_CABIN_CALENDAR_ID },
   ```

That's it! The system will automatically use the correct calendar for each property.
