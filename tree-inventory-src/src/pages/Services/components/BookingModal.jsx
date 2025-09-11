import React, { useState } from "react";
import format from "date-fns/format";
import "./BookingModal.scss";

const BookingModal = ({
  isOpen,
  onClose,
  startDate,
  endDate,
  propertyType,
  onConfirm,
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim() || !email.trim()) {
      setError("Please fill in all fields");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await onConfirm({
        rentalName: propertyType,
        name: name.trim(),
        email: email.trim(),
        rentalStart: startDate,
        rentalEnd: endDate,
      });
      // Reset form on success
      handleSuccess();
    } catch (err) {
      setError("Booking failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setName("");
      setEmail("");
      setError("");
      onClose();
    }
  };

  const handleSuccess = () => {
    setName("");
    setEmail("");
    setError("");
    onClose();
  };

  return (
    <div className="booking-modal-overlay" onClick={handleClose}>
      <div className="booking-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Book Your Stay</h2>
          <button
            className="close-button"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            ×
          </button>
        </div>

        <div className="modal-content">
          <div className="property-info">
            <h3>{propertyType}</h3>
            <div className="selected-dates">
              <p className="arrival-date">
                <strong>Arrival:</strong>{" "}
                {format(startDate, "EEEE, MMMM d, yyyy")}
              </p>
              <p className="departure-date">
                <strong>Departure:</strong>{" "}
                {format(endDate, "EEEE, MMMM d, yyyy")}
              </p>
              <p className="nights-count">
                <strong>Nights:</strong>{" "}
                {Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24))}
              </p>
            </div>
          </div>

          <div className="payment-notice">
            <div className="notice-icon">💳</div>
            <div className="notice-content">
              <h4>Payment Information</h4>
              <p>
                We don’t require upfront payment. Instead, after your stay we
                kindly ask for a <strong>donation</strong> to help us maintain
                the space for everyone.
              </p>
              <p className="important">
                <strong>Important:</strong> Your booking is confirmed once you
                receive a confirmation email. Please show up for your
                reservation or contact us at least 24 hours in advance if you
                need to cancel.
              </p>
              <p>maplegrovepermaculture@gmail.com</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="booking-form">
            <div className="form-group">
              <label htmlFor="name">Full Name *</label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                required
                disabled={isSubmitting}
              />
            </div>

            {error && <div className="error-message">{error}</div>}

            <div className="form-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="confirm-button"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Confirming..." : "Confirm Booking"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default BookingModal;
