# Events Feature Implementation Plan

## Overview

Build a complete events management system that allows users to view events, register with deposit payments, and make post-event sliding scale contributions. The system will integrate with existing Google Sheets storage, Stripe payments, and EmailJS email functionality.

## Architecture

### Data Storage (Google Sheets)

Two new sheets will be created:

1. **Events** - Stores event information
   - Columns: Event ID, Title, Description, Date, Time, Location, Deposit Amount, Visibility (public/private), External Form URL (optional), Sliding Scale Min, Sliding Scale Max, Created Date

2. **Event-Registrations** - Stores attendee registrations
   - Columns: Registration ID, Event ID, Name, Email, Phone, Dietary Restrictions, Deposit Paid (boolean), Deposit Payment Intent ID, Follow-up Payment Link, Registration Date

### Frontend Components

#### New Pages

- `tree-inventory-src/src/pages/Events/Events.js` - Main events listing page
- `tree-inventory-src/src/pages/Events/EventDetail.js` - Individual event detail/reservation page

#### New Components

- `tree-inventory-src/src/components/EventCard/EventCard.js` - Reusable event card component
- `tree-inventory-src/src/components/EventCard/eventCard.scss` - Event card styles
- `tree-inventory-src/src/components/EventRegistrationModal/EventRegistrationModal.js` - Registration form modal
- `tree-inventory-src/src/components/EventRegistrationModal/eventRegistrationModal.scss` - Modal styles
- `tree-inventory-src/src/components/EventsSection/EventsSection.js` - Homepage events section (3-4 events)
- `tree-inventory-src/src/components/EventsSection/eventsSection.scss` - Homepage section styles

#### Modified Files

- `tree-inventory-src/src/App.js` - Add `/events` route
- `tree-inventory-src/src/pages/Hero/Hero.js` - Add Events section component
- `tree-inventory-src/src/components/Header.js` - Add Events navigation link (if not already present)

### Backend API Endpoints

#### New Endpoints in `tree-inventory-src/backend/server.js`

- `GET /api/events` - Fetch all public events (or specific event by ID)
- `GET /api/events/:eventId` - Get single event details
- `POST /api/events/register` - Create event registration
- `POST /api/events/create-payment-link` - Generate Stripe Payment Link for sliding scale payment
- `GET /api/events/registrations/:eventId` - Get registrations for an event (admin)

#### Modified Files

- `tree-inventory-src/backend/utility/GoogleSheetsAPI.js` - Add functions:
  - `readEvents(auth, pageName)` - Read events from Google Sheets
  - `appendEventRegistration(auth, pageName, values)` - Store registration
  - `getEventRegistrations(auth, pageName, eventId)` - Get registrations for admin

### Payment Flow

1. **Deposit Payment** (during registration):
   - User fills registration form
   - If deposit required, create Stripe Payment Intent (reuse existing `/stripe/create-payment-intent`)
   - Process payment using existing Stripe React components
   - Store registration with `depositPaid: true` and payment intent ID

2. **Post-Event Payment** (sliding scale):
   - Generate Stripe Payment Link with variable amount
   - Store link in registration record
   - Send email with payment link (can be done manually or via EmailJS)
   - Payment link allows custom amount entry

### Email Integration

- Reuse existing EmailJS setup from `tree-inventory-src/src/components/api/api.js`
- Add new email template function: `sendEventRegistrationEmail()` - Sends confirmation with optional payment link
- Email includes: event details, registration confirmation, deposit receipt (if paid), follow-up payment link (if applicable)

### Redux State (Optional)

Consider adding events to Redux store:

- `tree-inventory-src/src/__redux/slices/EventsSlice.js` - Events state management
- Fetch events on app load or events page load

## Implementation Steps

### Phase 1: Data Structure & Backend

1. Create Google Sheets structure (Events and Event-Registrations sheets)
2. Add Google Sheets API functions for events CRUD operations
3. Create backend API endpoints for fetching events
4. Test data retrieval

### Phase 2: Frontend Display

1. Create EventCard component
2. Create Events page with event listings
3. Add Events section to Hero/homepage
4. Add routing for `/events` page
5. Style components to match existing design system

### Phase 3: Registration Flow

1. Create EventRegistrationModal component
2. Integrate Stripe payment for deposits
3. Connect registration form to backend API
4. Store registrations in Google Sheets
5. Add form validation and error handling

### Phase 4: Payment Links & Email

1. Implement Stripe Payment Link generation for sliding scale
2. Store payment links in registration records
3. Create email template for event registration confirmation
4. Integrate email sending with payment link

### Phase 5: Admin & Polish

1. Add admin view for event registrations (optional, can reuse Admin page)
2. Add private event link handling (direct access via URL)
3. Test complete flow end-to-end
4. Add loading states and error handling

## Technical Details

### Stripe Payment Links

Use Stripe API to create payment links with:

- Variable/custom amount capability
- Associated metadata (event ID, registration ID)
- One-time use or reusable as needed

### Private Events

- Events with `visibility: "private"` won't appear in public listings
- Accessible via direct link: `/events/:eventId` (if ID is known)
- Can be shared via URL without being indexed

### External Form Integration

- If `externalFormUrl` is provided, redirect user after deposit payment
- Otherwise, collect all info in modal and store internally

## Files to Create/Modify

### New Files

- `tree-inventory-src/src/pages/Events/Events.js`
- `tree-inventory-src/src/pages/Events/EventDetail.js`
- `tree-inventory-src/src/pages/Events/events.scss`
- `tree-inventory-src/src/components/EventCard/EventCard.js`
- `tree-inventory-src/src/components/EventCard/eventCard.scss`
- `tree-inventory-src/src/components/EventRegistrationModal/EventRegistrationModal.js`
- `tree-inventory-src/src/components/EventRegistrationModal/eventRegistrationModal.scss`
- `tree-inventory-src/src/components/EventsSection/EventsSection.js`
- `tree-inventory-src/src/components/EventsSection/eventsSection.scss`

### Modified Files

- `tree-inventory-src/src/App.js` - Add events route
- `tree-inventory-src/src/pages/Hero/Hero.js` - Add events section
- `tree-inventory-src/src/components/Header.js` - Add events link (if needed)
- `tree-inventory-src/backend/server.js` - Add events API endpoints
- `tree-inventory-src/backend/utility/GoogleSheetsAPI.js` - Add events functions
- `tree-inventory-src/src/components/api/api.js` - Add events API calls and email function

## Dependencies

No new dependencies required - will use existing:

- Stripe (`@stripe/stripe-js`, `@stripe/react-stripe-js`)
- EmailJS (`emailjs-com`)
- Google Sheets API (already configured)
- React Router (already configured)

## Task Breakdown

1. **Setup Google Sheets** - Create Events and Event-Registrations sheets in Google Sheets with proper column structure

2. **Backend Sheets API** - Add Google Sheets API functions for reading events and storing registrations in `backend/utility/GoogleSheetsAPI.js`

3. **Backend API Endpoints** - Create backend API endpoints in `server.js` for fetching events, creating registrations, and generating Stripe payment links

4. **Event Card Component** - Create EventCard component for displaying event information in a card format

5. **Events Page** - Create Events page component with event listings and routing

6. **Homepage Events Section** - Add EventsSection component to Hero page showing 3-4 featured events

7. **Registration Modal** - Create EventRegistrationModal component with form fields (name, email, phone, dietary restrictions)

8. **Stripe Deposit Integration** - Integrate Stripe payment for event deposits in registration modal

9. **Registration Backend Integration** - Connect registration form to backend API and store registrations in Google Sheets

10. **Stripe Payment Links** - Implement Stripe Payment Link generation for sliding scale post-event payments

11. **Email Integration** - Create email template function for event registration confirmation with payment link

12. **Private Events Handling** - Implement private event access via direct link (not in public listings)

13. **External Form Redirect** - Add support for redirecting to external forms after registration if configured

## Data Flow Diagram

```
User Views Events
    ↓
Homepage/Events Page displays events
    ↓
User clicks "Reserve Your Space"
    ↓
Registration Modal opens
    ↓
User fills form (name, email, phone, dietary)
    ↓
If deposit required:
    ↓
    Stripe Payment Intent created
    ↓
    User pays deposit
    ↓
Registration stored in Google Sheets
    ↓
Email sent with confirmation
    ↓
If sliding scale enabled:
    ↓
    Stripe Payment Link generated
    ↓
    Link stored in registration
    ↓
    Link sent via email (post-event)
```

## Google Sheets Schema

### Events Sheet

| Event ID | Title          | Description       | Date       | Time    | Location      | Deposit Amount | Visibility | External Form URL | Sliding Scale Min | Sliding Scale Max | Created Date |
| -------- | -------------- | ----------------- | ---------- | ------- | ------------- | -------------- | ---------- | ----------------- | ----------------- | ----------------- | ------------ |
| EVT001   | Workshop Title | Short description | 2024-06-15 | 2:00 PM | Location Name | 30             | public     |                   | 50                | 150               | 2024-01-01   |

### Event-Registrations Sheet

| Registration ID | Event ID | Name     | Email            | Phone    | Dietary Restrictions | Deposit Paid | Deposit Payment Intent ID | Follow-up Payment Link     | Registration Date |
| --------------- | -------- | -------- | ---------------- | -------- | -------------------- | ------------ | ------------------------- | -------------------------- | ----------------- |
| REG001          | EVT001   | John Doe | john@example.com | 555-1234 | Vegetarian           | TRUE         | pi_xxxxx                  | https://buy.stripe.com/... | 2024-01-15        |

## API Endpoint Specifications

### GET /api/events

**Query Parameters:**

- `eventId` (optional) - Get specific event
- `visibility` (optional) - Filter by visibility (public/private)

**Response:**

```json
{
  "events": [
    {
      "eventId": "EVT001",
      "title": "Workshop Title",
      "description": "Short description",
      "date": "2024-06-15",
      "time": "2:00 PM",
      "location": "Location Name",
      "depositAmount": 30,
      "visibility": "public",
      "externalFormUrl": "",
      "slidingScaleMin": 50,
      "slidingScaleMax": 150
    }
  ]
}
```

### POST /api/events/register

**Request Body:**

```json
{
  "eventId": "EVT001",
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "555-1234",
  "dietaryRestrictions": "Vegetarian",
  "depositPaymentIntentId": "pi_xxxxx" // if deposit paid
}
```

**Response:**

```json
{
  "success": true,
  "registrationId": "REG001",
  "followUpPaymentLink": "https://buy.stripe.com/..." // if sliding scale enabled
}
```

### POST /api/events/create-payment-link

**Request Body:**

```json
{
  "eventId": "EVT001",
  "registrationId": "REG001",
  "amount": 100 // optional, for variable amount
}
```

**Response:**

```json
{
  "paymentLink": "https://buy.stripe.com/...",
  "paymentLinkId": "plink_xxxxx"
}
```

## Notes

- Events feature is low urgency and can be iterative
- Private events accessible via direct link only
- Sliding scale payments can be sent post-event via email
- External form redirect is optional per event
- Admin can view registrations (can extend existing Admin page)
