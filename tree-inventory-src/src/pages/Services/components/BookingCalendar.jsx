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
import React, { useEffect, useState, useCallback } from "react";
import { sendBookingConfirmationEmail } from "../../../components/api/api";
import "./BookingCalendar.scss";
import BookingModal from "./BookingModal";
import Button from "../../../components/Button/Button";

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
  const [status, setStatus] = useState("Select your arrival date");
  const [blockedCheckInDays, setBlockedCheckInDays] = useState([]);
  const [blockedCheckOutDays, setBlockedCheckOutDays] = useState([]);
  const [mode, setMode] = useState("checkIn"); // 'checkIn' | 'checkOut'
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadBookedDates = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    setErrorMessage("");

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
        }`
      )
        .then((res) => {
          if (!res.ok) {
            throw new Error(`Google Calendar API error: ${res.status}`);
          }
          return res.json();
        })
        .catch((error) => {
          console.warn("Google Calendar fetch failed:", error.message);
          return { bookingPeriods: [] };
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
          .then((res) => {
            if (!res.ok) {
              throw new Error(`iCal API error: ${res.status}`);
            }
            return res.json();
          })
          .catch((error) => {
            console.warn("iCal fetch failed:", error.message);
            return { bookingPeriods: [] };
          });
        promises.push(icalPromise);
      });

      // Wait for all requests to complete
      const results = await Promise.all(promises);

      // Check if all requests failed
      const allFailed = results.every(
        (result) => !result.bookingPeriods || result.bookingPeriods.length === 0
      );
      if (allFailed && results.length > 0) {
        throw new Error("Unable to load availability data from any source");
      }

      // Combine all booked dates from all sources
      let allBookedPeriods = [];

      results.forEach((result) => {
        if (result.bookingPeriods) {
          allBookedPeriods.push(...result.bookingPeriods);
        }
      });

      // Build a list of all dates between (and including) startDate and endDate for every booking period
      const blockedCheckInDays = [];
      const blockedCheckOutDays = [];
      allBookedPeriods.forEach((period) => {
        const start = new Date(period.startDate);
        const end = new Date(period.endDate);
        let current = new Date(start);

        // Include middle + start days
        while (current < end) {
          blockedCheckInDays.push(current.toISOString().split("T")[0]);
          current.setDate(current.getDate() + 1);
        }
      });
      allBookedPeriods.forEach((period) => {
        const start = new Date(period.startDate);
        const end = new Date(period.endDate);
        let current = new Date(end);

        // Include middle + end days
        while (current > start) {
          blockedCheckOutDays.push(current.toISOString().split("T")[0]);
          current.setDate(current.getDate() - 1);
        }
      });

      setBlockedCheckInDays(blockedCheckInDays);
      setBlockedCheckOutDays(blockedCheckOutDays);
      setHasError(false);
      setErrorMessage("");
    } catch (error) {
      console.error("Error loading booked dates:", error);
      setHasError(true);
      setErrorMessage(error.message || "Failed to load availability data");
      // Set empty arrays to show all dates as available (safer than blocking everything)
      setBlockedCheckInDays([]);
      setBlockedCheckOutDays([]);
    } finally {
      setIsLoading(false);
    }
  }, [currentDate, targetCalendarId, propertyType]);

  // Load booked dates for the current month
  useEffect(() => {
    loadBookedDates();
  }, [loadBookedDates]);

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
    // if (daysInFuture > bookingBounds.MAX_FUTURE_DAYS) {
    if (daysInFuture > bookingBounds.MAX_FUTURE_DAYS) {
      setStatus(
        `Cannot book more than ${bookingBounds.MAX_FUTURE_DAYS} days in advance`
      );
      return;
    }

    // Phase 1: selecting check-in
    if (mode === "checkIn" || !startDate) {
      if (blockedCheckInDays.includes(dateStr)) return;
      setStartDate(date);
      setEndDate(null);
      setMode("checkOut");
      setStatus("Select your departure date");
      return;
    }

    // Phase 2: selecting check-out
    if (mode === "checkOut" && startDate && !endDate) {
      // Check if the selected date is after the start date
      if (date <= startDate) {
        setStatus("Departure date must be after arrival date");
        return;
      }

      // Don't allow clicking on blocked check-out dates
      if (blockedCheckOutDays.includes(dateStr)) {
        setStatus("That day is unavailable for check-out");
        return;
      }

      // Check booking duration limit
      const daysDifference = Math.ceil(
        (date - startDate) / (1000 * 60 * 60 * 24)
      );
      if (daysDifference > bookingBounds.MAX_BOOKING_DURATION) {
        setStatus(
          `Maximum booking duration is ${bookingBounds.MAX_BOOKING_DURATION} nights`
        );
        return;
      }

      // Check if any dates in the range are booked
      const dateRange = getDatesInRange(startDate, date);
      const hasBookedDates = dateRange.some((dateInRange) =>
        blockedCheckInDays.includes(format(dateInRange, "yyyy-MM-dd"))
      );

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

    // If both dates are selected, reset and start over
    if (mode === "checkOut") {
      // Treat a new click as a new check-in selection
      if (blockedCheckInDays.includes(dateStr)) return;
      setStartDate(date);
      setEndDate(null);
      setMode("checkOut");
      setStatus("Select your departure date");
      return;
    }
  }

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

  const isBlockedForMode = (date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    if (mode === "checkIn" || !startDate) {
      return blockedCheckInDays.includes(dateStr);
    }
    // mode === 'checkOut'
    if (!startDate) return true;
    if (date <= startDate) return true;
    if (blockedCheckOutDays.includes(dateStr)) return true;
    const nights = Math.ceil((date - startDate) / (1000 * 60 * 60 * 24));
    if (nights > bookingBounds.MAX_BOOKING_DURATION) return true;
    // ensure no occupied nights in between
    const dateRange = getDatesInRange(startDate, date);
    const hasOccupied = dateRange.some((dateInRange) =>
      blockedCheckInDays.includes(format(dateInRange, "yyyy-MM-dd"))
    );
    return hasOccupied;
  };

  // const isSelected = (date) => {
  //   if (!startDate) return false;

  //   // Check if date is the start date
  //   if (isSameDay(date, startDate)) return true;

  //   // Check if date is the end date
  //   if (endDate && isSameDay(date, endDate)) return true;

  //   // Check if date is in the range
  //   if (endDate && date > startDate && date < endDate) return true;

  //   return false;
  // };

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
      <header>
        <h3>Book {propertyType}</h3>
        <p>{bookingBounds.MAX_BOOKING_DURATION} nights max</p>
      </header>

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
        <Button onClick={prevMonth}>
          &lt; <span>Previous</span>
        </Button>
        <h4>{format(currentDate, "MMMM yyyy")}</h4>
        <Button onClick={nextMonth}>
          <span>Next</span> &gt;
        </Button>
      </div>

      <div className="calendar-grid">
        {/* Day headers */}
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day} className="day-header">
            {day}
          </div>
        ))}

        {/* Loading State */}
        {isLoading && (
          <div className="calendar-loading-overlay">
            <div className="loading-spinner"></div>
            <p>Loading availability...</p>
          </div>
        )}

        {/* Error State */}
        {hasError && !isLoading && (
          <div className="calendar-error-overlay">
            <div className="error-icon">⚠️</div>
            <p className="error-message">{errorMessage}</p>
            <button className="retry-button" onClick={() => loadBookedDates()}>
              Retry
            </button>
          </div>
        )}

        {/* Calendar days - only show when not loading and no error */}
        {!isLoading &&
          !hasError &&
          days.map((day) => {
            const isCurrentMonth = isSameMonth(day, currentDate);
            // const dateStr = format(day, "yyyy-MM-dd");
            const isBlockedDate = isBlockedForMode(day);
            const isStartDate = startDate && isSameDay(day, startDate);
            const isEndDate = endDate && isSameDay(day, endDate);
            const isInRangeDate = isInRange(day);
            const isTodayDate = isToday(day);

            // Check if date is beyond the future booking limit
            const today = new Date();
            const daysInFuture = Math.ceil(
              (day - today) / (1000 * 60 * 60 * 24)
            );
            const isBeyondFutureLimit =
              daysInFuture > bookingBounds.MAX_FUTURE_DAYS;

            // Build CSS classes based on date state
            const dayClasses = [
              "calendar-day",
              // show blocked days as booked-style for the current phase
              isBlockedDate && "booked",
              isStartDate && "start-date",
              isEndDate && "end-date",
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
                  !isCurrentMonth || isBlockedDate || isBeyondFutureLimit
                  // || checking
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
        {/* Action Buttons */}
        {(startDate || endDate) && !isLoading && !hasError && (
          <div className="action-buttons">
            <Button
              className="clear-button"
              onClick={() => {
                setCheckInDate(null);
                setCheckOutDate(null);
                setStartDate(null);
                setEndDate(null);
                setMode("checkIn");
                setStatus("Select your arrival date");
              }}
            >
              Clear Selection
            </Button>

            <Button
              className="book-button"
              onClick={handleBookClick}
              disabled={!checkInDate || !checkOutDate}
            >
              Book {propertyType}
            </Button>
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
