import addMonths from "date-fns/addMonths";
import eachDayOfInterval from "date-fns/eachDayOfInterval";
import endOfMonth from "date-fns/endOfMonth";
import endOfWeek from "date-fns/endOfWeek";
import format from "date-fns/format";
import isSameDay from "date-fns/isSameDay";
import isSameMonth from "date-fns/isSameMonth";
import isToday from "date-fns/isToday";
import startOfMonth from "date-fns/startOfMonth";
import startOfWeek from "date-fns/startOfWeek";
import subMonths from "date-fns/subMonths";
import React, { useEffect, useState } from "react";
import { sendBookingConfirmationEmail } from "../../../components/api/api";
import "./BookingCalendar.scss";
import BookingModal from "./BookingModal";

const API_URL = process.env.REACT_APP_BACKEND_URL || "/api";

export default function BookingCalendar({
  calendarId,
  propertyType,
  bookingBounds = { MAX_FUTURE_DAYS: 60, MAX_BOOKING_DURATION: 5 },
}) {
  // const targetCalendarId = calendarId || process.env.REACT_APP_CALENDAR_ID;
  const targetCalendarId = calendarId || process.env.REACT_APP_CALENDAR_ID;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [checking, setChecking] = useState(false);
  const [bookedDates, setBookedDates] = useState([]);

  // Two-phase booking state
  const [selectionPhase, setSelectionPhase] = useState("checkin"); // 'checkin' | 'checkout'
  const [checkInDate, setCheckInDate] = useState(null);
  const [checkOutDate, setCheckOutDate] = useState(null);
  const [checkInAvailability, setCheckInAvailability] = useState([]);
  const [checkOutAvailability, setCheckOutAvailability] = useState([]);

  // Load booked dates for the current month
  useEffect(() => {
    loadBookedDates();
  }, [currentDate, targetCalendarId]);

  async function loadBookedDates() {
    try {
      const startOfCurrentMonth = startOfMonth(currentDate);
      const endOfCurrentMonth = endOfMonth(currentDate);
      const startDateStr = format(startOfCurrentMonth, "yyyy-MM-dd");
      const endDateStr = format(endOfCurrentMonth, "yyyy-MM-dd");

      // Fetch from both Google Calendar and iCal sources
      const promises = [];

      // Google Calendar - fetch both check-in and check-out availability
      const googleCalendarPromise = fetch(
        `${API_URL}/check-availability?startDate=${startDateStr}&endDate=${endDateStr}${
          targetCalendarId ? `&calendarId=${targetCalendarId}` : ""
        }&availabilityType=both`
      )
        .then((res) => res.json())
        .catch((error) => {
          console.log("Error fetching Google Calendar dates:", error);
          return { bookedDates: [], checkInBlocked: [], checkOutBlocked: [] };
        });

      promises.push(googleCalendarPromise);

      // iCal sources - configure based on property type
      const icalUrls = [];

      if (propertyType === "Yurt") {
        icalUrls.push(
          "https://calendar.google.com/calendar/ical/e9m22pj2r04p6q067ptr7pbh1pomtrse%40import.calendar.google.com/public/basic.ics"
        );
      } else if (propertyType === "Dome") {
        icalUrls.push(
          "https://www.airbnb.ca/calendar/ical/1041725069586524761.ics?s=fe70e9636431233fba486b4fd80c04dd"
        );
      }

      // Add iCal requests for each URL
      icalUrls.forEach((icalUrl) => {
        const icalPromise = fetch(
          `${API_URL}/get-ical-dates?icalUrl=${encodeURIComponent(
            icalUrl
          )}&startDate=${startDateStr}&endDate=${endDateStr}`
        )
          .then((res) => res.json())
          .catch((error) => {
            console.log(`Error fetching iCal dates from ${icalUrl}:`, error);
            return { bookedDates: [] };
          });
        promises.push(icalPromise);
      });

      // Wait for all requests to complete
      const results = await Promise.all(promises);

      // Combine all booked dates from all sources
      let allBookedDates = [];
      let allCheckInBlocked = [];
      let allCheckOutBlocked = [];

      results.forEach((result, index) => {
        if (index === 0) {
          // First result is from Google Calendar with availability data
          if (result.bookedDates && Array.isArray(result.bookedDates)) {
            allBookedDates = [...allBookedDates, ...result.bookedDates];
          }
          if (result.checkInBlocked && Array.isArray(result.checkInBlocked)) {
            allCheckInBlocked = [
              ...allCheckInBlocked,
              ...result.checkInBlocked,
            ];
          }
          if (result.checkOutBlocked && Array.isArray(result.checkOutBlocked)) {
            allCheckOutBlocked = [
              ...allCheckOutBlocked,
              ...result.checkOutBlocked,
            ];
          }
        } else {
          // Other results are from iCal sources
          if (result.bookedDates && Array.isArray(result.bookedDates)) {
            allBookedDates = [...allBookedDates, ...result.bookedDates];
            // iCal dates affect both check-in and check-out availability
            allCheckInBlocked = [...allCheckInBlocked, ...result.bookedDates];
            allCheckOutBlocked = [...allCheckOutBlocked, ...result.bookedDates];
          }
        }
      });

      // Remove duplicates and sort
      const uniqueBookedDates = [...new Set(allBookedDates)].sort();
      const uniqueCheckInBlocked = [...new Set(allCheckInBlocked)].sort();
      const uniqueCheckOutBlocked = [...new Set(allCheckOutBlocked)].sort();

      // Debug logging
      console.log("=== FRONTEND AVAILABILITY DEBUG ===");
      console.log("Unique booked dates:", uniqueBookedDates);
      console.log("Check-in blocked:", uniqueCheckInBlocked);
      console.log("Check-out blocked:", uniqueCheckOutBlocked);
      console.log("Current selection phase:", selectionPhase);

      setBookedDates(uniqueBookedDates);
      setCheckInAvailability(uniqueCheckInBlocked);
      setCheckOutAvailability(uniqueCheckOutBlocked);
    } catch (error) {
      console.log("Error loading booked dates:\n", error);
    }
  }

  async function handleDateClick(date) {
    if (selectionPhase === "checkin") {
      handleCheckInSelection(date);
    } else {
      handleCheckOutSelection(date);
    }
  }

  const handleCheckInSelection = (date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    const today = new Date();
    const daysInFuture = Math.ceil((date - today) / (1000 * 60 * 60 * 24));

    console.log("=== CHECK-IN SELECTION DEBUG ===");
    console.log("Selected date:", dateStr);
    console.log("Check-in blocked dates:", checkInAvailability);
    console.log("Is date blocked?", checkInAvailability.includes(dateStr));

    // Check if date is within allowed future range
    if (daysInFuture > bookingBounds.MAX_FUTURE_DAYS) {
      setStatus(
        `Cannot book more than ${bookingBounds.MAX_FUTURE_DAYS} days in advance`
      );
      return;
    }

    // Check if date is available for check-in
    if (checkInAvailability.includes(dateStr)) {
      setStatus("This date is not available for check-in");
      return;
    }

    setCheckInDate(date);
    setStartDate(date); // Keep for backward compatibility
    setSelectionPhase("checkout");
    setStatus("Select your check-out date");
  };

  const handleCheckOutSelection = (date) => {
    const dateStr = format(date, "yyyy-MM-dd");

    console.log("=== CHECK-OUT SELECTION DEBUG ===");
    console.log("Selected date:", dateStr);
    console.log("Check-out blocked dates:", checkOutAvailability);
    console.log("Is date blocked?", checkOutAvailability.includes(dateStr));

    // Check if date is available for check-out
    if (checkOutAvailability.includes(dateStr)) {
      setStatus("This date is not available for check-out");
      return;
    }

    // Check if check-out is after check-in
    if (date <= checkInDate) {
      setStatus("Check-out date must be after check-in date");
      return;
    }

    // Check booking duration limit
    const daysDifference = Math.ceil(
      (date - checkInDate) / (1000 * 60 * 60 * 24)
    );
    if (daysDifference > bookingBounds.MAX_BOOKING_DURATION) {
      setStatus(
        `Maximum booking duration is ${bookingBounds.MAX_BOOKING_DURATION} nights`
      );
      return;
    }

    setCheckOutDate(date);
    setEndDate(date); // Keep for backward compatibility
    setStatus("Click 'Book' to continue.");
  };

  const handleBackToCheckIn = () => {
    setSelectionPhase("checkin");
    setCheckInDate(null);
    setCheckOutDate(null);
    setStartDate(null);
    setEndDate(null);
    setStatus("Select your check-in date");
  };

  // Helper function to get all dates in a range
  // Excludes the checkout day (end date) to allow same-day turnarounds
  const getDatesInRange = (start, end) => {
    const dates = [];
    let currentDate = new Date(start);

    while (currentDate < end) {
      dates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return dates;
  };

  // Function to open the booking modal
  const handleBookClick = () => {
    if (startDate && endDate) {
      setIsModalOpen(true);
    }
  };

  async function handleBookingConfirm(bookingData) {
    try {
      // For testing purposes, allow booking without date selection
      if (!startDate || !endDate) {
        try {
          const emailSent = await sendBookingConfirmationEmail(
            bookingData.rentalName,
            bookingData.name,
            new Date(),
            bookingData.email,
            bookingData.rentalStart,
            bookingData.rentalEnd
          );

          if (emailSent) {
            setStatus("Test email sent successfully! Check your email.");
          } else {
            setStatus("Failed to send test email. Check console for errors.");
          }
        } catch (error) {
          console.error("Error calling sendBookingConfirmationEmail:", error);
          setStatus("Error testing email service. Check console for details.");
        }
        return Promise.resolve();
      }

      const startDateStr = format(startDate, "yyyy-MM-dd");
      const endDateStr = format(endDate, "yyyy-MM-dd");

      // Book the entire date range in one call
      const res = await fetch(`${API_URL}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: startDateStr,
          endDate: endDateStr,
          name: bookingData.name,
          email: bookingData.email,
          calendarId: targetCalendarId,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.message || "Booking failed");
      }

      setStatus("Booked successfully! Check your email for confirmation.");

      // Send confirmation email
      const emailSent = await sendBookingConfirmationEmail(
        bookingData.rentalName,
        bookingData.name,
        new Date(),
        bookingData.email,
        bookingData.rentalStart || startDateStr,
        bookingData.rentalEnd || endDateStr
      );

      if (!emailSent) {
        console.warn("Booking successful but email failed to send");
      }

      loadBookedDates(); // Refresh booked dates
      // Reset date selection
      setStartDate(null);
      setEndDate(null);
      return Promise.resolve();
    } catch (error) {
      console.error("Booking error:", error);
      throw error;
    }
  }

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

  // Generate calendar days
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const isBooked = (date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    if (selectionPhase === "checkin") {
      return checkInAvailability.includes(dateStr);
    } else {
      return checkOutAvailability.includes(dateStr);
    }
  };

  const isSelected = (date) => {
    // Check if date is the check-in date
    if (checkInDate && isSameDay(date, checkInDate)) return true;

    // Check if date is the check-out date
    if (checkOutDate && isSameDay(date, checkOutDate)) return true;

    // Check if date is in the range
    if (
      checkInDate &&
      checkOutDate &&
      date > checkInDate &&
      date < checkOutDate
    )
      return true;

    return false;
  };

  const isInRange = (date) => {
    if (!checkInDate || !checkOutDate) return false;
    return date > checkInDate && date < checkOutDate;
  };

  const isCheckInDate = (date) => {
    return checkInDate && isSameDay(date, checkInDate);
  };

  const isCheckOutDate = (date) => {
    return checkOutDate && isSameDay(date, checkOutDate);
  };

  return (
    <div className="booking-calendar">
      <h3>Book {propertyType}</h3>

      {/* Phase Indicator */}
      <div className="phase-indicator">
        <div
          className={`phase-step ${
            selectionPhase === "checkin"
              ? "active"
              : checkInDate
              ? "completed"
              : ""
          }`}
        >
          <span className="phase-number">1</span>
          <span className="phase-label">Select Check-in</span>
        </div>
        <div
          className={`phase-step ${
            selectionPhase === "checkout"
              ? "active"
              : checkOutDate
              ? "completed"
              : ""
          }`}
        >
          <span className="phase-number">2</span>
          <span className="phase-label">Select Check-out</span>
        </div>
      </div>

      {/* Calendar Header */}
      <div className="calendar-header">
        <button onClick={prevMonth}>&lt; Previous</button>
        <h4>{format(currentDate, "MMMM yyyy")}</h4>
        <button onClick={nextMonth}>Next &gt;</button>
      </div>

      <div className="calendar-grid">
        {/* Day headers */}
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day} className="day-header">
            {day}
          </div>
        ))}

        {/* Calendar days */}
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isBookedDate = isBooked(day);
          const isCheckInDateSelected = isCheckInDate(day);
          const isCheckOutDateSelected = isCheckOutDate(day);
          const isInRangeDate = isInRange(day);
          const isTodayDate = isToday(day);

          // Check if date is beyond the future booking limit
          const today = new Date();
          const daysInFuture = Math.ceil((day - today) / (1000 * 60 * 60 * 24));
          const isBeyondFutureLimit =
            daysInFuture > bookingBounds.MAX_FUTURE_DAYS;

          // Build CSS classes based on date state
          const dayClasses = [
            "calendar-day",
            isBookedDate && "booked",
            isCheckInDateSelected && "checkin-date",
            isCheckOutDateSelected && "checkout-date",
            isInRangeDate && "in-range",
            isTodayDate && "today",
            !isCurrentMonth && "other-month",
            isBeyondFutureLimit && "beyond-limit",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={day.toString()}
              onClick={() => handleDateClick(day)}
              disabled={
                !isCurrentMonth ||
                isBookedDate ||
                isBeyondFutureLimit ||
                checking
              }
              className={dayClasses}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>

      {/* Status Display */}
      {status && (
        <div
          className={`status-display ${
            status.includes("successfully") ? "success" : "info"
          }`}
        >
          {status}
        </div>
      )}

      <div className="legend">
        {/* <div className="legend-items">
          <div className="legend-item">
            <div className="legend-color booked"></div>
            <span>Unavailable</span>
          </div>
          <div className="legend-item">
            <div className="legend-color checkin-date"></div>
            <span>Check-in</span>
          </div>
          <div className="legend-item">
            <div className="legend-color checkout-date"></div>
            <span>Check-out</span>
          </div>
          <div className="legend-item">
            <div className="legend-color in-range"></div>
            <span>Selected Range</span>
          </div>
          <div className="legend-item">
            <div className="legend-color today"></div>
            <span>Today</span>
          </div>
        </div> */}

        {/* Action Buttons */}
        {(checkInDate || checkOutDate) && (
          <div className="action-buttons">
            {selectionPhase === "checkout" && (
              <button className="back-button" onClick={handleBackToCheckIn}>
                ← Back to Check-in
              </button>
            )}

            <button
              className="clear-button"
              onClick={() => {
                setCheckInDate(null);
                setCheckOutDate(null);
                setStartDate(null);
                setEndDate(null);
                setSelectionPhase("checkin");
                setStatus("");
              }}
            >
              Clear Selection
            </button>

            <button
              className="book-button"
              onClick={handleBookClick}
              disabled={!checkInDate || !checkOutDate}
            >
              Book {propertyType}
            </button>
          </div>
        )}
      </div>

      {/* Booking Modal */}
      <BookingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        startDate={startDate}
        endDate={endDate}
        propertyType={propertyType}
        onConfirm={handleBookingConfirm}
      />
    </div>
  );
}
