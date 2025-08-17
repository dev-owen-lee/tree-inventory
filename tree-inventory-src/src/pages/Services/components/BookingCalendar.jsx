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

const API_URL = "/api"; // Adjust if needed

export default function BookingCalendar({ calId, propertyType }) {
  const calendarId = calId || process.env.REACT_APP_CALENDAR_ID;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState(null);
  const [bookedDates, setBookedDates] = useState([]);

  // Load booked dates for the current month
  useEffect(() => {
    loadBookedDates();
  }, [currentDate]);

  async function loadBookedDates() {
    try {
      const startOfCurrentMonth = startOfMonth(currentDate);
      const endOfCurrentMonth = endOfMonth(currentDate);

      const res = await fetch(
        `${API_URL}/check-availability?startDate=${format(
          startOfCurrentMonth,
          "yyyy-MM-dd"
        )}&endDate=${format(endOfCurrentMonth, "yyyy-MM-dd")}${
          calendarId ? `&calendarId=${calendarId}` : ""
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

  async function check(date) {
    setChecking(true);
    setStatus("");
    setAvailable(null);
    try {
      const dateStr = format(date, "yyyy-MM-dd");
      // const res = await fetch(
      //   `${API_URL}/check-availability?date=${dateStr}${
      //     calendarId ? `&calendarId=${calendarId}` : ""
      //   }`
      // );
      const res = await fetch(`${API_URL}/test-calendar`);
      const data = await res.json();
      setAvailable(data.available);
      setSelectedDate(date);
    } catch (error) {
      console.log(error);
      setStatus("Error checking");
    }
    setChecking(false);
  }

  async function book() {
    setStatus("");
    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const res = await fetch(`${API_URL}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: dateStr, name, email, calendarId }),
      });
      const data = await res.json();
      setStatus(data.success ? "Booked!" : data.message || "Failed");
      if (data.success) {
        setAvailable(false);
        loadBookedDates(); // Refresh booked dates
      }
    } catch {
      setStatus("Booking failed");
    }
  }

  const handleDateClick = (date) => {
    check(date);
  };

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
    return selectedDate && isSameDay(date, selectedDate);
  };

  return (
    <div style={{ padding: "20px", maxWidth: "600px" }}>
      <h3>Book {propertyType}</h3>

      {/* Calendar Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <button onClick={prevMonth} style={{ padding: "5px 10px" }}>
          &lt; Previous
        </button>
        <h4>{format(currentDate, "MMMM yyyy")}</h4>
        <button onClick={nextMonth} style={{ padding: "5px 10px" }}>
          Next &gt;
        </button>
      </div>

      {/* Calendar Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "2px",
          marginBottom: "20px",
        }}
      >
        {/* Day headers */}
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            style={{
              padding: "10px",
              textAlign: "center",
              fontWeight: "bold",
              backgroundColor: "#f0f0f0",
            }}
          >
            {day}
          </div>
        ))}

        {/* Calendar days */}
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isBookedDate = isBooked(day);
          const isSelectedDate = isSelected(day);
          const isTodayDate = isToday(day);

          return (
            <button
              key={day.toString()}
              onClick={() => handleDateClick(day)}
              disabled={!isCurrentMonth || isBookedDate || checking}
              style={{
                padding: "10px",
                border: "1px solid #ddd",
                backgroundColor: isBookedDate
                  ? "#ff6b6b"
                  : isSelectedDate
                  ? "#4CAF50"
                  : isTodayDate
                  ? "#e3f2fd"
                  : "white",
                color: isBookedDate
                  ? "white"
                  : isSelectedDate
                  ? "white"
                  : isCurrentMonth
                  ? "black"
                  : "#ccc",
                cursor: isCurrentMonth && !isBookedDate ? "pointer" : "default",
                fontWeight: isTodayDate ? "bold" : "normal",
              }}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ marginBottom: "20px", fontSize: "14px" }}>
        <div style={{ display: "flex", gap: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <div
              style={{
                width: "20px",
                height: "20px",
                backgroundColor: "#ff6b6b",
              }}
            ></div>
            <span>Booked</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <div
              style={{
                width: "20px",
                height: "20px",
                backgroundColor: "#4CAF50",
              }}
            ></div>
            <span>Selected</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <div
              style={{
                width: "20px",
                height: "20px",
                backgroundColor: "#e3f2fd",
              }}
            ></div>
            <span>Today</span>
          </div>
        </div>
      </div>

      {/* Booking Form */}
      {selectedDate && (
        <div
          style={{
            marginTop: "20px",
            padding: "20px",
            border: "1px solid #ddd",
            borderRadius: "5px",
          }}
        >
          <h4>Selected: {format(selectedDate, "MMMM d, yyyy")}</h4>
          {available === false && (
            <p style={{ color: "red" }}>This date is already booked</p>
          )}
          {available === true && (
            <div>
              <input
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ marginRight: "10px", padding: "8px", width: "150px" }}
              />
              <input
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ marginRight: "10px", padding: "8px", width: "200px" }}
              />
              <button
                onClick={book}
                disabled={!name || !email || checking}
                style={{
                  padding: "8px 16px",
                  backgroundColor: "#4CAF50",
                  color: "white",
                  border: "none",
                  borderRadius: "3px",
                }}
              >
                {checking ? "Checking..." : "Book"}
              </button>
            </div>
          )}
          {status && (
            <p style={{ marginTop: "10px", fontWeight: "bold" }}>{status}</p>
          )}
        </div>
      )}
    </div>
  );
}
