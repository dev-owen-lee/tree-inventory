import React, { useState, useEffect } from "react";
import format from "date-fns/format";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import {
  createPaymentIntent,
  getAdminSettings,
} from "../../../components/api/api";
import "./BookingModal.scss";

// Stripe payment component
const StripePaymentForm = ({
  onPaymentSuccess,
  onPaymentError,
  isSubmitting,
  onSubmit,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [paymentError, setPaymentError] = useState("");

  // Handle form submission for credit card payments
  useEffect(() => {
    console.log("Stripe useEffect triggered:", {
      onSubmit,
      stripe: !!stripe,
      elements: !!elements,
      isSubmitting,
    });

    if (onSubmit && stripe && elements && isSubmitting) {
      console.log("Processing Stripe payment...");
      const handlePayment = async () => {
        try {
          console.log("Calling stripe.confirmPayment...");
          const result = await stripe.confirmPayment({
            elements,
            redirect: "if_required",
          });

          console.log("Stripe payment result:", result);

          if (result.error) {
            console.error("Stripe payment error:", result.error);
            setPaymentError(result.error.message);
            onPaymentError(result.error.message);
          } else if (
            result.paymentIntent &&
            result.paymentIntent.status === "succeeded"
          ) {
            console.log("Payment succeeded!");
            setPaymentError(""); // Clear any previous errors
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
  const [adminSettings, setAdminSettings] = useState([]);

  // Helper function to get admin setting value by key
  const getAdminSetting = (key) => {
    const setting = adminSettings.find((s) => s.key === key);
    return setting ? setting.value : null;
  };

  // Calculate cleaning fee based on admin settings
  const cleaningFeeAmount = parseFloat(getAdminSetting("CLEANING FEE")) || 40;
  const chargeYurtFee = getAdminSetting("CHARGE_YURT_CLEANING_FEE") === "YES";
  const chargeDomeFee = getAdminSetting("CHARGE_DOME_CLEANING_FEE") === "YES";
  const cleaningFee =
    (propertyType === "Dome" && chargeDomeFee) ||
    (propertyType === "Yurt" && chargeYurtFee)
      ? cleaningFeeAmount
      : 0;
  const hst = cleaningFee * 0.14; // 14% HST on cleaning fee
  const creditCardFee = payWithCreditCard ? (cleaningFee + hst) * 0.03 : 0;
  const totalAmount = cleaningFee + hst + creditCardFee;

  // Load admin settings and Stripe configuration
  useEffect(() => {
    if (isOpen) {
      // Fetch admin settings
      getAdminSettings()
        .then((settings) => {
          if (settings) {
            setAdminSettings(settings);
          }
        })
        .catch((error) => {
          console.error("Error fetching admin settings:", error);
        });

      // Fetch Stripe configuration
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
    if (payWithCreditCard && isOpen) {
      const totalInCents = Math.round(totalAmount * 100);
      createPaymentIntent(totalInCents).then((res) => {
        setClientSecret(res);
      });
    }
  }, [payWithCreditCard, isOpen, totalAmount]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log("Form submitted!", { payWithCreditCard, isSubmitting });

    if (!name.trim() || !email.trim()) {
      setError("Please fill in all fields");
      return;
    }

    setIsSubmitting(true);
    setError(""); // Clear any previous errors

    try {
      // If no cleaning fee required, proceed directly
      if (cleaningFee === 0) {
        console.log(`Processing ${propertyType} booking (no payment required)`);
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
      }
      // For properties with cleaning fee and e-transfer, proceed directly
      else if (!payWithCreditCard) {
        console.log("Processing e-transfer payment");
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
      } else {
        console.log("Credit card payment - waiting for Stripe to process");
        // For credit card payments, the Stripe component will handle the payment
        // and call handleStripePaymentSuccess when complete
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
    setError(""); // Clear any existing errors when switching payment methods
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
              {propertyType === "Dome" ? (
                <>
                  <h4>Payment Information</h4>
                  <strong>
                    {getAdminSetting("DOME_PAYMENT_INFORMATION_HEADER") ||
                      "We're offering this space for up to two nights within the next two weeks on a gift-economy basis."}
                  </strong>
                  <p>
                    {getAdminSetting("DOME_PAYMENT_INFORMATION_BODY") ||
                      "That means you'll pay a $40 booking/cleaning fee, and after your stay you can give back in whatever way feels fair, reasonable, or inspiring—whether that's a monetary gift, a non-monetary gift, or a work exchange during your visit."}
                  </p>
                  <p className="important">
                    <strong>Important:</strong> Your booking is confirmed once
                    you receive a confirmation email. If you need to cancel
                    please reach out asap. We'll refund the booking fee as long
                    as it is 24hrs before your check in time of 2pm.
                  </p>
                </>
              ) : (
                <>
                  <h4>Booking Information</h4>
                  <strong>
                    {getAdminSetting("YURT_PAYMENT_INFORMATION_HEADER") ||
                      "We're offering this space for up to two nights within the next two weeks on a gift-economy basis."}
                  </strong>
                  <p>
                    {getAdminSetting("YURT_PAYMENT_INFORMATION_BODY") ||
                      "This yurt is available free of charge. After your stay you can give back in whatever way feels fair, reasonable, or inspiring—whether that's a monetary gift, a non-monetary gift, or a work exchange during your visit."}
                  </p>
                  <p className="important">
                    <strong>Important:</strong> Your booking is confirmed once
                    you receive a confirmation email. If you need to cancel
                    please reach out asap.
                  </p>
                </>
              )}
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
