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
  createBookingPaymentIntent,
  getBookingQuote,
} from "../../../components/api/api";
import Button from "../../../components/Button/Button";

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
  propertyId,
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
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [bookingComplete, setBookingComplete] = useState(null);
  const displayName = propertyConfig?.displayName || propertyType;
  const pricingModel =
    quote?.pricingModel || propertyConfig?.pricingModel || "gift_economy";
  const isFixedNightly = pricingModel === "fixed_nightly";
  const requiresPayment = quote?.requiresPayment ?? false;
  const etransferTotal = quote?.etransferTotal ?? 0;
  const creditCardTotal = quote?.creditCardTotal ?? 0;
  const displayTotal = payWithCreditCard ? creditCardTotal : etransferTotal;

  const paymentHeader =
    propertyConfig?.paymentHeader ||
    (isFixedNightly
      ? "Your stay total is due at booking."
      : "We're offering this space on a gift-economy basis.");

  const paymentBody =
    propertyConfig?.paymentBody ||
    (isFixedNightly
      ? "You'll pay the full amount (nightly rate, cleaning fee, and taxes) to confirm your reservation."
      : "After your stay you can give back in whatever way feels fair, reasonable, or inspiring.");

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      setError("");
      setBookingComplete(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      fetch(`${process.env.REACT_APP_BACKEND_URL}/config`)
        .then((res) => res.json())
        .then((config) => {
          setStripePublishableKey(config.publishableKey);
        })
        .catch((err) => {
          console.error("Error fetching publishable key:", err);
        });
    }
  }, [isOpen]);

  useEffect(() => {
    if (stripePublishableKey) {
      setStripePromise(loadStripe(stripePublishableKey));
    }
  }, [stripePublishableKey]);

  useEffect(() => {
    if (!isOpen || !propertyId || !startDate || !endDate) {
      setQuote(null);
      return;
    }

    const startDateStr = format(startDate, "yyyy-MM-dd");
    const endDateStr = format(endDate, "yyyy-MM-dd");

    setQuoteLoading(true);

    getBookingQuote(propertyId, startDateStr, endDateStr)
      .then((data) => {
        setQuote(data);
      })

      .finally(() => {
        setQuoteLoading(false);
      });
  }, [isOpen, propertyId, startDate, endDate]);

  useEffect(() => {
    if (!payWithCreditCard || !isOpen || !requiresPayment || !propertyId) {
      setClientSecret("");

      return;
    }

    const startDateStr = format(startDate, "yyyy-MM-dd");

    const endDateStr = format(endDate, "yyyy-MM-dd");

    createBookingPaymentIntent(propertyId, startDateStr, endDateStr).then(
      (secret) => {
        setClientSecret(secret);
      },
    );
  }, [
    payWithCreditCard,
    isOpen,
    requiresPayment,
    propertyId,
    startDate,
    endDate,
  ]);

  if (!isOpen) return null;

  const buildConfirmPayload = (paymentMethod, totalAmount) => ({
    rentalName: propertyType,
    name: name.trim(),
    email: email.trim(),
    rentalStart: startDate,
    rentalEnd: endDate,
    paymentMethod,
    totalAmount,
    pricingModel,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim() || !email.trim()) {
      setError("Please fill in all fields");

      return;
    }

    if (quoteLoading) {
      setError("Loading pricing, please wait...");

      return;
    }

    setIsSubmitting(true);

    setError("");

    try {
      if (!requiresPayment) {
        await onConfirm(buildConfirmPayload("none", 0));

        showBookingComplete("none");
      } else if (!payWithCreditCard) {
        await onConfirm(buildConfirmPayload("etransfer", etransferTotal));

        showBookingComplete("etransfer");
      }
    } catch (err) {
      console.error("Booking error:", err);

      setError("Booking failed. Please try again.");

      setIsSubmitting(false);
    }
  };

  const handleStripePaymentSuccess = async () => {
    try {
      await onConfirm(buildConfirmPayload("credit", creditCardTotal));

      showBookingComplete("credit");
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
    if (bookingComplete) {
      handleDismiss();
      return;
    }

    if (!isSubmitting) {
      setName("");
      setEmail("");
      setError("");
      setPayWithCreditCard(false);
      setClientSecret("");
      setQuote(null);
      onClose();
    }
  };

  const showBookingComplete = (paymentMethod) => {
    setIsSubmitting(false);
    setBookingComplete({
      paymentMethod,
      email: email.trim(),
      etransferTotal,
      creditCardTotal,
    });
  };

  const handleDismiss = () => {
    setIsSubmitting(false);
    setBookingComplete(null);
    setName("");
    setEmail("");
    setError("");
    setPayWithCreditCard(false);
    setClientSecret("");
    setQuote(null);
    onClose();
  };

  const togglePaymentMethod = () => {
    setPayWithCreditCard(!payWithCreditCard);

    setError("");
  };

  const nights =
    quote?.nights ?? Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

  return (
    <div className="booking-modal-overlay" onClick={handleClose}>
      <div className="booking-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{bookingComplete ? "Booking Confirmed" : "Book Your Stay"}</h2>

          <button
            className="close-button"
            onClick={handleClose}
            disabled={isSubmitting && !bookingComplete}
          >
            ×
          </button>
        </div>

        <div className="modal-content">
          {bookingComplete ? (
            <div className="booking-complete">
              <div className="property-info">
                <h3>{displayName}</h3>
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
                    <strong>Nights:</strong> {nights}
                  </p>
                </div>
              </div>

              <div className="payment-notice">
                <div className="notice-icon">✓</div>
                <div className="notice-content">
                  <h4>Booking confirmed</h4>
                  <p>
                    A confirmation email was sent to{" "}
                    <strong>{bookingComplete.email}</strong>.
                  </p>

                  {bookingComplete.paymentMethod === "etransfer" && (
                    <>
                      <strong>
                        Send ${bookingComplete.etransferTotal.toFixed(2)} by
                        e-transfer to maplegrovepermaculture@gmail.com
                      </strong>
                      <p className="important">
                        <strong>Important:</strong> Payment must be received
                        within 24 hours or the booking will be cancelled.
                      </p>
                    </>
                  )}

                  {bookingComplete.paymentMethod === "credit" && (
                    <p>
                      Your payment of{" "}
                      <strong>
                        ${bookingComplete.creditCardTotal.toFixed(2)}
                      </strong>{" "}
                      has been processed.
                    </p>
                  )}
                </div>
              </div>

              <div className="booking-complete-actions">
                <Button type="button" onClick={handleDismiss}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="property-info">
                <h3>{displayName}</h3>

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
                    <strong>Nights:</strong> {nights}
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
                    <strong>Important:</strong> Your booking is confirmed once
                    you receive a confirmation email. If you need to cancel
                    please reach out asap.
                    {(requiresPayment || isFixedNightly) &&
                      " Refunds are available up to 24 hours before your 2pm check-in time."}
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

                {quoteLoading && (
                  <p className="quote-loading">Calculating your total...</p>
                )}

                {!quoteLoading && requiresPayment && quote && (
                  <>
                    <div className="payment-summary">
                      <h4>Payment Summary</h4>

                      <div className="payment-breakdown">
                        {isFixedNightly && quote.nightlySubtotal > 0 && (
                          <>
                            {quote.hasWeekdayRateOverride &&
                              quote.weekdayNights > 0 &&
                              quote.weekdayNightlyRate != null && (
                                <div className="payment-line">
                                  <span>
                                    ${quote.weekdayNightlyRate.toFixed(2)} ×{" "}
                                    {quote.weekdayNights} weekday night
                                    {quote.weekdayNights !== 1 ? "s" : ""}:
                                  </span>

                                  <span>
                                    ${quote.weekdaySubtotal.toFixed(2)}
                                  </span>
                                </div>
                              )}

                            {(!quote.hasWeekdayRateOverride ||
                              quote.weekendNights > 0) &&
                              quote.nightlyRate > 0 && (
                                <div className="payment-line">
                                  <span>
                                    ${quote.nightlyRate.toFixed(2)} ×{" "}
                                    {quote.hasWeekdayRateOverride
                                      ? quote.weekendNights
                                      : quote.nights}{" "}
                                    {quote.hasWeekdayRateOverride
                                      ? "weekend "
                                      : ""}
                                    night
                                    {(quote.hasWeekdayRateOverride
                                      ? quote.weekendNights
                                      : quote.nights) !== 1
                                      ? "s"
                                      : ""}
                                    :
                                  </span>

                                  <span>
                                    $
                                    {(quote.hasWeekdayRateOverride
                                      ? quote.weekendSubtotal
                                      : quote.nightlySubtotal
                                    ).toFixed(2)}
                                  </span>
                                </div>
                              )}
                          </>
                        )}

                        {quote.cleaningFee > 0 && (
                          <div className="payment-line">
                            <span>Cleaning Fee:</span>

                            <span>${quote.cleaningFee.toFixed(2)}</span>
                          </div>
                        )}

                        <div className="payment-line">
                          <span>HST (14%):</span>

                          <span>${quote.hst.toFixed(2)}</span>
                        </div>

                        {payWithCreditCard && (
                          <div className="payment-line">
                            <span>Credit Card Fee (3%):</span>

                            <span>${quote.creditCardFee.toFixed(2)}</span>
                          </div>
                        )}

                        <div className="payment-line total">
                          <span>Total:</span>

                          <span>${displayTotal.toFixed(2)}</span>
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
                        <Elements
                          stripe={stripePromise}
                          options={{ clientSecret }}
                        >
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
                            <strong>${etransferTotal.toFixed(2)}</strong> to:
                          </p>

                          <p className="etransfer-email">
                            maplegrovepermaculture@gmail.com
                          </p>

                          <p>
                            If payment is not recieved within 24 hours, the
                            booking will be cancelled.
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
                    disabled={
                      isSubmitting ||
                      quoteLoading ||
                      (payWithCreditCard && requiresPayment && !clientSecret)
                    }
                  >
                    {isSubmitting
                      ? payWithCreditCard
                        ? "Processing Payment..."
                        : "Processing..."
                      : "Confirm Booking"}
                  </button>
                </div>

                {isSubmitting && payWithCreditCard && requiresPayment && (
                  <div className="loading-feedback">
                    <div className="loading-spinner"></div>

                    <p>Processing your payment securely...</p>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingModal;
