import React, { useState, useEffect } from "react";
import format from "date-fns/format";
import addMonths from "date-fns/addMonths";
import subMonths from "date-fns/subMonths";
import startOfMonth from "date-fns/startOfMonth";
import endOfMonth from "date-fns/endOfMonth";
import eachDayOfInterval from "date-fns/eachDayOfInterval";
import startOfWeek from "date-fns/startOfWeek";
import endOfWeek from "date-fns/endOfWeek";
import isSameMonth from "date-fns/isSameMonth";
import isSameDay from "date-fns/isSameDay";
import isToday from "date-fns/isToday";
import BookingModal from "./BookingModal";
import "./BookingCalendar.scss";
import { sendBookingConfirmationEmail } from "../../../components/api/api";
import Button from "../../../components/Button/Button";

const API_URL = "/api";

export default function BookingCalendar({
  calendarId,
  propertyType,
  bookingBounds = { MAX_FUTURE_DAYS: 60, MAX_BOOKING_DURATION: 5 },
}) {
  const targetCalendarId = calendarId || process.env.REACT_APP_CALENDAR_ID;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [checking, setChecking] = useState(false);
  const [bookedDates, setBookedDates] = useState([]);

  // Load booked dates for the current month
  useEffect(() => {
    loadBookedDates();
  }, [currentDate, targetCalendarId]);

  async function loadBookedDates() {
    try {
      const startOfCurrentMonth = startOfMonth(currentDate);
      const endOfCurrentMonth = endOfMonth(currentDate);

      const res = await fetch(
        `${API_URL}/check-availability?startDate=${format(
          startOfCurrentMonth,
          "yyyy-MM-dd"
        )}&endDate=${format(endOfCurrentMonth, "yyyy-MM-dd")}${
          targetCalendarId ? `&calendarId=${targetCalendarId}` : ""
        }`
      );
      const data = await res.json();
      if (data.bookedDates) {
        setBookedDates(data.bookedDates);
      }
    } catch (error) {
      console.log("Error loading booked dates:", error);
    }
  }

  async function handleDateClick(date) {
    const dateStr = format(date, "yyyy-MM-dd");
    const today = new Date();
    const daysInFuture = Math.ceil((date - today) / (1000 * 60 * 60 * 24));

    // Check if date is within allowed future range
    if (daysInFuture > bookingBounds.MAX_FUTURE_DAYS) {
      setStatus(
        `Cannot book more than ${bookingBounds.MAX_FUTURE_DAYS} days in advance`
      );
      return;
    }

    // Don't allow clicking on booked dates
    if (bookedDates.includes(dateStr)) {
      return;
    }

    // If no start date is selected, set it
    if (!startDate) {
      setStartDate(date);
      setEndDate(null);
      setStatus("Select your departure date");
      return;
    }

    // If start date is selected but no end date
    if (startDate && !endDate) {
      // Check if the selected date is after the start date
      if (date <= startDate) {
        setStatus("Departure date must be after arrival date");
        return;
      }

      // Check booking duration limit
      const daysDifference = Math.ceil(
        (date - startDate) / (1000 * 60 * 60 * 24)
      );
      if (daysDifference > bookingBounds.MAX_BOOKING_DURATION) {
        setStatus(
          `Maximum booking duration is ${bookingBounds.MAX_BOOKING_DURATION} days`
        );
        return;
      }

      // Check if any dates in the range are booked
      const dateRange = getDatesInRange(startDate, date);
      const hasBookedDates = dateRange.some((dateInRange) =>
        bookedDates.includes(format(dateInRange, "yyyy-MM-dd"))
      );

      if (hasBookedDates) {
        setStatus("Some dates in this range are already booked");
        return;
      }

      setEndDate(date);
      setStatus("Click 'Book' to continue.");
      return;
    }

    // If both dates are selected, reset and start over
    setStartDate(date);
    setEndDate(null);
    setStatus("Select your departure date");
  }

  // Helper function to get all dates in a range
  const getDatesInRange = (start, end) => {
    const dates = [];
    let currentDate = new Date(start);

    while (currentDate <= end) {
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

      // Book each date in the range
      const dateRange = getDatesInRange(startDate, endDate);

      for (const date of dateRange) {
        const dateStr = format(date, "yyyy-MM-dd");
        const res = await fetch(`${API_URL}/book`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: dateStr,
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
    return bookedDates.includes(format(date, "yyyy-MM-dd"));
  };

  const isSelected = (date) => {
    if (!startDate) return false;

    // Check if date is the start date
    if (isSameDay(date, startDate)) return true;

    // Check if date is the end date
    if (endDate && isSameDay(date, endDate)) return true;

    // Check if date is in the range
    if (endDate && date > startDate && date < endDate) return true;

    return false;
  };

  const isInRange = (date) => {
    if (!startDate || !endDate) return false;
    return date > startDate && date < endDate;
  };

  return (
    <div className="booking-calendar">
      <h3>Book {propertyType}</h3>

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
          const isStartDate = startDate && isSameDay(day, startDate);
          const isEndDate = endDate && isSameDay(day, endDate);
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
        <div className="legend-items">
          <div className="legend-item">
            <div className="legend-color booked"></div>
            <span>Booked</span>
          </div>
          <div className="legend-item">
            <div className="legend-color arrival-departure"></div>
            <span>Arrival/Departure</span>
          </div>
          <div className="legend-item">
            <div className="legend-color selected-range"></div>
            <span>Selected Range</span>
          </div>
          <div className="legend-item">
            <div className="legend-color today"></div>
            <span>Today</span>
          </div>
        </div>

        {/* Action Buttons */}
        {(startDate || endDate) && (
          <div className="action-buttons">
            <button
              className="clear-button"
              onClick={() => {
                setStartDate(null);
                setEndDate(null);
                setStatus("");
              }}
            >
              Clear Selection
            </button>

            <button
              className="book-button"
              onClick={handleBookClick}
              disabled={!startDate || !endDate}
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
