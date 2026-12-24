import { useState, useEffect, useRef } from "react";
import "./checkout.scss";
import { useSelector } from "react-redux";
import { Link, useNavigate, useLocation } from "react-router-dom";
import CheckoutForm from "./CheckoutForm";
import { loadStripe } from "@stripe/stripe-js";
import { createStorePaymentIntent } from "../../components/api/api";
import StoreDataUnavailable from "./StoreDataUnavailable";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const Checkout = () => {
  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripePromise, setStripePromise] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [clientSecret, setClientSecret] = useState("");
  const [payWithCreditCard, setPayWithCreditCard] = useState(false);
  const cartItems = useSelector((state) => state.storeSlice.cartContents);
  const appliedCoupons = useSelector(
    (state) => state.storeSlice.appliedCoupons,
  );
  const { data, storeDataStatus } = useSelector((state) => ({
    data: state.storeSlice.pickupLocations,
    storeDataStatus: state.storeSlice.storeDataStatus,
  }));
  const isNavigatingAway = useRef(false);

  useEffect(() => {
    fetch(`${process.env.REACT_APP_BACKEND_URL}/config`)
      .then((res) => res.json())
      .then((config) => {
        setStripePublishableKey(config.publishableKey);
      })
      .catch((error) => {
        console.error("Error fetching publishable key:", error);
      });
  }, []);

  useEffect(() => {
    if (stripePublishableKey) {
      setStripePromise(loadStripe(stripePublishableKey));
    }
  }, [stripePublishableKey]);

  useEffect(() => {
    if (isNavigatingAway.current || !location.pathname.includes("/checkout")) {
      return;
    }

    if (cartItems.length === 0 && location.pathname.includes("/checkout")) {
      navigate("/store/review-cart");
      return;
    }

    if (!payWithCreditCard || cartItems.length === 0) {
      setClientSecret("");
      return;
    }

    const totals = getTotals();
    if (totals.total < 0 || totals.subtotal < 0) {
      console.error("Invalid totals detected:", totals);
      navigate("/store/review-cart");
      return;
    }

    createStorePaymentIntent({
      items: cartItems.map((item) => ({
        title: item.title,
        size: item.size,
        quantity: item.numInCart,
      })),
      couponCodes: appliedCoupons.map((coupon) => coupon.code),
    }).then((res) => {
      if (!res) {
        console.error("Failed to create payment intent");
        alert(
          "Checkout could not price this cart. Please return to the cart and try again.",
        );
        navigate("/store/review-cart");
        return;
      }
      setClientSecret(res);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems, appliedCoupons, location.pathname, payWithCreditCard]);

  const getTotals = () => {
    let totals = { subtotal: 0, tax: 0, credit: 0, couponSavings: 0, total: 0 };

    cartItems.forEach((item) => {
      totals.subtotal += parseFloat(item.price) * item.numInCart;
    });

    appliedCoupons.forEach((coupon) => {
      totals.couponSavings += parseFloat(coupon.dollarsSaved);
    });

    let subtotalAfterCoupons = totals.subtotal - totals.couponSavings;
    totals.tax = subtotalAfterCoupons * 0.14;
    totals.credit = (subtotalAfterCoupons + totals.tax) * 0.03;
    totals.total = subtotalAfterCoupons + totals.tax + totals.credit;
    return totals;
  };

  if (storeDataStatus === "failed") {
    return (
      <div className="checkout-container">
        <div className="checkout-title-container">
          <h1>Checkout</h1>
          <Link to="/store/review-cart" className="store-back-link">
            <FontAwesomeIcon icon={faArrowLeft} />
            Return to cart
          </Link>
        </div>
        <StoreDataUnavailable />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="checkout-container">
        <div className="checkout-title-container">
          <h1>Checkout</h1>
          <Link to="/store/review-cart" className="store-back-link">
            <FontAwesomeIcon icon={faArrowLeft} />
            Return to cart
          </Link>
          <h2 className="loading">Loading...</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-container">
      <div className="checkout-title-container">
        <h1>Checkout</h1>
        <Link to="/store/review-cart" className="store-back-link">
          <FontAwesomeIcon icon={faArrowLeft} />
          Return to cart
        </Link>
      </div>
      <div className="checkout-form-container">
        <CheckoutForm
          getTotals={getTotals}
          pickupLocations={data}
          appliedCoupons={appliedCoupons}
          payWithCreditCard={payWithCreditCard}
          onPaymentMethodChange={setPayWithCreditCard}
          stripePromise={stripePromise}
          clientSecret={clientSecret}
          onOrderComplete={() => {
            isNavigatingAway.current = true;
          }}
        />
      </div>
    </div>
  );
};

export default Checkout;
