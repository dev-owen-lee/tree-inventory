import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { clearCart } from "../../__redux/slices/StoreSlice";
import {
  completeStoreCardCheckout,
  sendOrderConfirmationEmail,
  submitStoreEtransfer,
} from "../../components/api/api";
import Button from "../../components/Button/Button";
import { formatCurrency } from "../../utility/UtilityFuncs";
import {
  validatePaymentCalculations,
  validateStripeAmount,
} from "../../utility/validatePayment";
import "./checkoutForm.scss";

function cartPayload(cartItems, appliedCoupons) {
  return {
    items: cartItems.map((item) => ({
      title: item.title,
      size: item.size,
      quantity: item.numInCart,
    })),
    couponCodes: appliedCoupons.map((coupon) => coupon.code),
  };
}

function CardPaymentSection({
  paymentElementReady,
  setPaymentElementReady,
  paymentError,
  setPaymentError,
  submitting,
  onSubmitCard,
}) {
  const stripe = useStripe();
  const elements = useElements();

  useEffect(() => {
    if (!stripe && !elements) {
      const timeout = setTimeout(() => {
        setPaymentError(true);
      }, 5000);
      return () => clearTimeout(timeout);
    }
  }, [stripe, elements, setPaymentError]);

  useEffect(() => {
    if (stripe && elements && !paymentElementReady) {
      const timeout = setTimeout(() => {
        if (!paymentElementReady) {
          setPaymentError(true);
        }
      }, 10000);
      return () => clearTimeout(timeout);
    }
  }, [stripe, elements, paymentElementReady, setPaymentError]);

  return (
    <>
      {paymentError && (
        <div className="payment-error-message">
          <p>
            <strong>
              We're experiencing technical difficulties with our credit card
              payment system.
            </strong>
          </p>
          <p>Please complete your order using one of these alternatives:</p>
          <ul>
            <li>
              <strong>Pay by E-Transfer:</strong> Click "Pay with E-Transfer"
              above to complete your order
            </li>
            <li>
              <strong>Contact us:</strong> Email us at{" "}
              <a href="mailto:maplegrovepermaculture@gmail.com">
                maplegrovepermaculture@gmail.com
              </a>{" "}
              and we'll help you complete your order
            </li>
          </ul>
          <p>
            We apologize for the inconvenience and appreciate your patience!
          </p>
        </div>
      )}
      {!paymentError && (
        <PaymentElement
          onReady={() => {
            setPaymentElementReady(true);
            setPaymentError(null);
          }}
          onError={(error) => {
            console.error("PaymentElement error:", error);
            setPaymentError(true);
          }}
          required
        />
      )}
      {!paymentError && (
        <Button
          type="button"
          className={`submit-button button-animation ${submitting ? "submitting" : ""}`}
          disabled={submitting || !paymentElementReady}
          onClick={() => onSubmitCard(stripe, elements)}
        >
          {submitting ? (
            <div className="button-loading-content">
              <div className="button-spinner"></div>
              <p>Processing Payment...</p>
            </div>
          ) : (
            <p>Complete Order</p>
          )}
        </Button>
      )}
    </>
  );
}

function CheckoutForm({
  pickupLocations,
  getTotals,
  appliedCoupons,
  onOrderComplete,
  payWithCreditCard,
  onPaymentMethodChange,
  stripePromise,
  clientSecret,
}) {
  const [formData, setFormData] = useState({
    date: "",
    name: "",
    email: "",
    phone: "",
    total: "",
    pickupLocation: "",
    itemsPurchased: "",
    orderId: "",
    paidWith: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [paymentElementReady, setPaymentElementReady] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.storeSlice.cartContents);
  const navigate = useNavigate();

  useEffect(() => {
    if (!payWithCreditCard) {
      setPaymentElementReady(false);
      setPaymentError(null);
    }
  }, [payWithCreditCard]);

  const finishOrder = (orderId, grandTotal) => {
    if (onOrderComplete) {
      onOrderComplete();
    }
    navigate(
      `/thank-you?payWithCreditCard=${payWithCreditCard}&orderId=${orderId}&grandTotal=${grandTotal}`,
    );
    window.scrollTo(0, 0);
    setTimeout(() => {
      dispatch(clearCart());
    }, 100);
  };

  const validateCheckout = () => {
    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.phone.trim() ||
      !formData.pickupLocation
    ) {
      setPaymentError(true);
      alert("Please fill in your contact details and pickup location.");
      return null;
    }
    const totals = getTotals();
    const validation = validatePaymentCalculations(
      totals,
      cartItems,
      appliedCoupons,
      payWithCreditCard,
    );
    if (!validation.isValid) {
      console.error("Payment validation failed:", validation.errors);
      setPaymentError(true);
      alert(
        "There was an error calculating your order total. Please refresh the page and try again.",
      );
      return null;
    }
    if (validation.warnings.length > 0) {
      console.warn("Payment validation warnings:", validation.warnings);
    }
    return totals;
  };

  const checkoutFields = () => ({
    name: formData.name,
    email: formData.email,
    phone: formData.phone,
    pickupLocation: formData.pickupLocation,
    ...cartPayload(cartItems, appliedCoupons),
  });

  const handleEtransferSubmit = async (e) => {
    e.preventDefault();
    setPaymentError(null);
    const totals = validateCheckout();
    if (!totals) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitStoreEtransfer(checkoutFields());
      finishOrder(result.orderId, result.total);
    } catch (error) {
      console.error("Error during form submission:", error);
      setPaymentError(true);
      setSubmitting(false);
    }
  };

  const handleCardSubmit = async (stripe, elements) => {
    setPaymentError(null);
    if (!stripe || !elements) {
      setPaymentError(true);
      return;
    }
    if (!paymentElementReady) {
      setPaymentError(true);
      return;
    }

    const totals = validateCheckout();
    if (!totals) {
      return;
    }

    setSubmitting(true);
    try {
      const paymentElement = elements.getElement("payment");
      if (!paymentElement) {
        throw new Error("PaymentElement not found");
      }

      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.origin + "/thank-you",
        },
        redirect: "if_required",
      });

      if (result.error) {
        throw new Error(result.error.message);
      }

      if (
        result.paymentIntent &&
        result.paymentIntent.status === "succeeded"
      ) {
        const stripeAmount = result.paymentIntent.amount;
        const stripeValidation = validateStripeAmount(
          stripeAmount,
          totals.total,
        );
        if (!stripeValidation.isValid) {
          console.error(
            "Stripe amount validation failed:",
            stripeValidation.errors,
          );
        }

        const completed = await completeStoreCardCheckout({
          paymentIntentId: result.paymentIntent.id,
          ...checkoutFields(),
        });

        const itemsPurchased = cartItems.map(
          (item) =>
            `${item.size ? `${item.size} - ` : ""} ${item.title}(${item.numInCart})`,
        );
        const emailCosts = {
          subtotal: formatCurrency(completed.subtotal),
          total: formatCurrency(completed.total),
          couponSavings: formatCurrency(completed.couponSavings),
          tax: formatCurrency(completed.tax),
          credit: formatCurrency(completed.credit),
        };

        try {
          await sendOrderConfirmationEmail({
            name: formData.name,
            emailAddress: formData.email,
            costs: emailCosts,
            itemsPurchased: itemsPurchased.join("\n"),
            pickupLocation: formData.pickupLocation,
            orderId: completed.orderId,
          });
        } catch (emailError) {
          console.error("Confirmation email failed:", emailError);
        }

        finishOrder(completed.orderId, completed.total);
      } else {
        throw new Error("Payment not successful");
      }
    } catch (error) {
      console.error("Error during form submission:", error);
      setPaymentError(true);
      setSubmitting(false);
    }
  };

  const getTotalItemCount = () => {
    return cartItems.reduce((total, item) => total + item.numInCart, 0);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const togglePaymentMethod = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onPaymentMethodChange(!payWithCreditCard);
    setPaymentError(null);
  };

  return (
    <form
      className="form-container"
      onSubmit={payWithCreditCard ? (e) => e.preventDefault() : handleEtransferSubmit}
    >
      <div className="contact-details">
        <h2>What's your digits?</h2>
        <div className="form-group">
          <label htmlFor="name">Name:</label>
          <input
            type="text"
            id="name"
            name="name"
            placeholder="Enter Name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="phone">Phone:</label>
          <input
            type="tel"
            id="phone"
            placeholder="(123) 456-7890"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="email">Email:</label>
          <input
            placeholder="example@email.com"
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </div>
      </div>
      <div className="pickup-locations">
        <h2 id="pickup-location-title" className="display-font">
          Pickup Location:
        </h2>
        {(pickupLocations || []).map((location, index) => (
          <div className="location-item" key={index}>
            <input
              type="radio"
              id={`location${index}`}
              name="pickupLocation"
              value={location.LOCATION}
              onChange={handleChange}
              required={index === 0}
            />
            <label htmlFor={`location${index}`}>
              <span className="location">{location.LOCATION}</span> <br />{" "}
              {location.DATE} - {location.TIME}
            </label>
          </div>
        ))}
      </div>
      <div className="order-summary-container">
        <div className="order-summary-title-container display-font">
          <h2>Order Summary</h2>
          <p>{getTotalItemCount()} Items</p>
        </div>
        <div className="order-financial-info">
          <div>
            <h3>Subtotal:</h3>{" "}
            <span className="subtotal">
              <h3>{formatCurrency(getTotals().subtotal)}</h3>
            </span>
          </div>
          {appliedCoupons.length > 0 &&
            appliedCoupons.map((coupon, index) => (
              <div key={index}>
                <h3>{coupon.code}:</h3>
                <span className="subtotal">
                  <h3>- {formatCurrency(coupon.dollarsSaved)}</h3>
                </span>
              </div>
            ))}
          <div>
            <h3>Tax (14%):</h3>{" "}
            <span className="subtotal">
              <h3>{formatCurrency(getTotals().tax)}</h3>
            </span>
          </div>
          <div>
            <div>
              <h3>Credit Card Fee:</h3> <p>3% charge for credit card*</p>
            </div>
            <span className="est-taxes">
              <h3>
                {payWithCreditCard
                  ? formatCurrency(getTotals().credit)
                  : formatCurrency(0)}
              </h3>
            </span>
          </div>
          <div className="total">
            <h2>Total: </h2>{" "}
            <span>
              <h2>
                {payWithCreditCard
                  ? formatCurrency(getTotals().total)
                  : formatCurrency(
                      getTotals().subtotal -
                        getTotals().couponSavings +
                        getTotals().tax,
                    )}
              </h2>
            </span>
          </div>
        </div>
      </div>
      <div className="payment-section">
        <h2>Payment Details</h2>
        <Button type="button" variant="secondary" onClick={togglePaymentMethod}>
          {payWithCreditCard ? "Pay with E-Transfer" : "Pay With Credit Card"}
        </Button>
        {payWithCreditCard && (!stripePromise || !clientSecret) && !paymentError && (
          <p>Loading card payment...</p>
        )}
        {payWithCreditCard && stripePromise && clientSecret && (
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <CardPaymentSection
              paymentElementReady={paymentElementReady}
              setPaymentElementReady={setPaymentElementReady}
              paymentError={paymentError}
              setPaymentError={setPaymentError}
              submitting={submitting}
              onSubmitCard={handleCardSubmit}
            />
          </Elements>
        )}
        {!payWithCreditCard && (
          <div className="etransfer-payment-container">
            <p>
              To pay with Interac E-Transfer:
              <br />
              <span className="bold">
                Send an E-Transfer of{" "}
                <span className="dollar-total">
                  {formatCurrency(
                    getTotals().subtotal -
                      getTotals().couponSavings +
                      getTotals().tax,
                  )}
                  $
                </span>{" "}
                to maplegrovepermaculture@gmail.com
              </span>
            </p>
            <br />
            <p>
              Once the payment is confirmed, your order will be completed and
              you will receive a confirmation email!
            </p>
            <br />
          </div>
        )}
        {!payWithCreditCard && (
          <Button
            type="submit"
            className={`submit-button button-animation ${submitting ? "submitting" : ""}`}
            disabled={submitting}
          >
            {submitting ? (
              <div className="button-loading-content">
                <div className="button-spinner"></div>
                <p>Submitting Order...</p>
              </div>
            ) : (
              <p>Pay with E-Transfer</p>
            )}
          </Button>
        )}
      </div>
    </form>
  );
}

export default CheckoutForm;
