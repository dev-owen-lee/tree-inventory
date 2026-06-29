import React, { useState, useEffect } from "react";
import format from "date-fns/format";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { createPaymentIntent } from "../../../components/api/api";
import "./BookingModal.scss";

const StripePaymentForm = ({
  onPaymentSuccess,
  onPaymentError,
  isSubmitting,
  onSubmit,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    if (onSubmit && stripe && elements && isSubmitting) {
      const handlePayment = async () => {
        try {
          const result = await stripe.confirmPayment({
            elements,
            redirect: "if_required",
          });

          if (result.error) {
            console.error("Stripe payment error:", result.error);
            setPaymentError(result.error.message);
            onPaymentError(result.error.message);
          } else if (
            result.paymentIntent &&
            result.paymentIntent.status === "succeeded"
          ) {
            setPaymentError("");
            onPaymentSuccess();
          }
        } catch (error) {
          console.error("Stripe payment exception:", error);
          setPaymentError("Payment failed. Please try again.");
          onPaymentError("Payment failed. Please try again.");
        }
      };

      handlePayment();
    }
  }, [
    onSubmit,
    stripe,
    elements,
    isSubmitting,
    onPaymentSuccess,
    onPaymentError,
  ]);

  return (
    <div
      className={`stripe-payment-container ${
        paymentError ? "payment-error" : ""
      }`}
    >
      <PaymentElement />
      {paymentError && (
        <div className="payment-error-message">
          <span className="error-icon">⚠️</span>
          <span>{paymentError}</span>
        </div>
      )}
    </div>
  );
};

const BookingModal = ({
  isOpen,
  onClose,
  startDate,
  endDate,
  propertyType,
  propertyConfig,
  onConfirm,
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripePromise, setStripePromise] = useState(null);
  const [clientSecret, setClientSecret] = useState("");
  const [payWithCreditCard, setPayWithCreditCard] = useState(false);

  const cleaningFee = propertyConfig?.cleaningFee ?? 0;
  const hst = cleaningFee * 0.14;
  const creditCardFee = payWithCreditCard ? (cleaningFee + hst) * 0.03 : 0;
  const totalAmount = cleaningFee + hst + creditCardFee;

  const paymentHeader =
    propertyConfig?.paymentHeader ||
    "We're offering this space on a gift-economy basis.";
  const paymentBody =
    propertyConfig?.paymentBody ||
    "After your stay you can give back in whatever way feels fair, reasonable, or inspiring.";

  useEffect(() => {
    if (isOpen) {
      fetch(`${process.env.REACT_APP_BACKEND_URL}/config`)
        .then((res) => res.json())
        .then((config) => {
          setStripePublishableKey(config.publishableKey);
        })
        .catch((error) => {
          console.error("Error fetching publishable key:", error);
        });
    }
  }, [isOpen]);

  useEffect(() => {
    if (stripePublishableKey) {
      setStripePromise(loadStripe(stripePublishableKey));
    }
  }, [stripePublishableKey]);

  useEffect(() => {
    if (payWithCreditCard && isOpen && totalAmount > 0) {
      const totalInCents = Math.round(totalAmount * 100);
      createPaymentIntent(totalInCents).then((res) => {
        setClientSecret(res);
      });
    }
  }, [payWithCreditCard, isOpen, totalAmount]);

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
      if (cleaningFee === 0) {
        await onConfirm({
          rentalName: propertyType,
          name: name.trim(),
          email: email.trim(),
          rentalStart: startDate,
          rentalEnd: endDate,
          paymentMethod: "none",
          totalAmount: 0,
        });
        handleSuccess();
      } else if (!payWithCreditCard) {
        await onConfirm({
          rentalName: propertyType,
          name: name.trim(),
          email: email.trim(),
          rentalStart: startDate,
          rentalEnd: endDate,
          paymentMethod: "etransfer",
          totalAmount: cleaningFee + hst,
        });
        handleSuccess();
      }
    } catch (err) {
      console.error("Booking error:", err);
      setError("Booking failed. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleStripePaymentSuccess = async () => {
    try {
      await onConfirm({
        rentalName: propertyType,
        name: name.trim(),
        email: email.trim(),
        rentalStart: startDate,
        rentalEnd: endDate,
        paymentMethod: "credit",
        totalAmount: totalAmount,
      });
      handleSuccess();
    } catch (err) {
      setError("Booking failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStripePaymentError = (errorMessage) => {
    setError(errorMessage);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setName("");
      setEmail("");
      setError("");
      setPayWithCreditCard(false);
      setClientSecret("");
      onClose();
    }
  };

  const handleSuccess = () => {
    setName("");
    setEmail("");
    setError("");
    setPayWithCreditCard(false);
    setClientSecret("");
    onClose();
  };

  const togglePaymentMethod = () => {
    setPayWithCreditCard(!payWithCreditCard);
    setError("");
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
                <strong>Check In:</strong>
                <p>After 2pm, {format(startDate, "EEEE, MMMM d")}</p>
              </p>
              <p className="departure-date">
                <strong>Check Out:</strong>
                <p>Before 11am, {format(endDate, "EEEE, MMMM d")}</p>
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
              <strong>{paymentHeader}</strong>
              <p>{paymentBody}</p>
              <p className="important">
                <strong>Important:</strong> Your booking is confirmed once you
                receive a confirmation email. If you need to cancel please reach
                out asap.
                {cleaningFee > 0 &&
                  " We'll refund the booking fee as long as it is 24hrs before your check in time of 2pm."}
              </p>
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

            {cleaningFee > 0 && (
              <>
                <div className="payment-summary">
                  <h4>Payment Summary</h4>
                  <div className="payment-breakdown">
                    <div className="payment-line">
                      <span>Cleaning Fee:</span>
                      <span>${cleaningFee.toFixed(2)}</span>
                    </div>
                    <div className="payment-line">
                      <span>HST (14%):</span>
                      <span>${hst.toFixed(2)}</span>
                    </div>
                    {payWithCreditCard && (
                      <div className="payment-line">
                        <span>Credit Card Fee (3%):</span>
                        <span>${creditCardFee.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="payment-line total">
                      <span>Total:</span>
                      <span>${totalAmount.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
                <div className="payment-method-section">
                  <h4>Payment Method</h4>
                  <button
                    type="button"
                    className="payment-toggle-button"
                    onClick={togglePaymentMethod}
                    disabled={isSubmitting}
                  >
                    {payWithCreditCard
                      ? "Pay with E-Transfer"
                      : "Pay with Credit Card"}
                  </button>

                  {payWithCreditCard && stripePromise && clientSecret && (
                    <Elements stripe={stripePromise} options={{ clientSecret }}>
                      <StripePaymentForm
                        onPaymentSuccess={handleStripePaymentSuccess}
                        onPaymentError={handleStripePaymentError}
                        isSubmitting={isSubmitting}
                        onSubmit={isSubmitting}
                      />
                    </Elements>
                  )}

                  {!payWithCreditCard && (
                    <div className="etransfer-instructions">
                      <p>
                        <strong>E-Transfer Instructions:</strong>
                      </p>
                      <p>
                        Send an E-Transfer of{" "}
                        <strong>${(cleaningFee + hst).toFixed(2)}</strong> to:
                      </p>
                      <p className="etransfer-email">
                        maplegrovepermaculture@gmail.com
                      </p>
                      <p>
                        If payment is not recieved within 24 hours, the booking
                        will be cancelled.
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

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
                disabled={isSubmitting || (payWithCreditCard && !clientSecret)}
              >
                {isSubmitting
                  ? payWithCreditCard
                    ? "Processing Payment..."
                    : "Processing..."
                  : "Confirm Booking"}
              </button>
            </div>

            {isSubmitting && payWithCreditCard && cleaningFee > 0 && (
              <div className="loading-feedback">
                <div className="loading-spinner"></div>
                <p>Processing your payment securely...</p>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default BookingModal;
