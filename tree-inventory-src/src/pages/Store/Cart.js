import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "../../components/Button/Button";
import "./cart.scss";

import { Link, useNavigate } from "react-router-dom";
import {
  changeAppliedCoupon,
  removeFromCart,
  updateCartItemQuantity,
} from "../../__redux/slices/StoreSlice";
import MissingInventoryModal from "../../components/MissingInventoryModal";
import {
  formatCurrency,
  getInventoryForVariety,
} from "../../utility/UtilityFuncs";
import { lookupCoupon } from "../../components/api/api";
import { mapCouponFromSheet } from "../../__redux/slices/StoreSlice";
import { isCouponValidForCart } from "../../utility/couponCart";
import { storeImageFallback, storeImageSrc } from "../../utility/storeImage";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import StoreDataUnavailable from "./StoreDataUnavailable";

const Cart = () => {
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.storeSlice.cartContents);
  const appliedCoupons = useSelector(
    (state) => state.storeSlice.appliedCoupons,
  );
  const { storeData, storeDataStatus } = useSelector((state) => ({
    storeData: state.storeSlice.googleSheetData,
    storeDataStatus: state.storeSlice.storeDataStatus,
  }));
  const [couponInput, setCouponInput] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [outOfStockItems, setOutOfStockItems] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      clearTimeout(displayInvalidCouponMessage);
    };
  }, []);

  useEffect(() => {
    displayInvalidCouponMessage();
  }, [couponMessage]);

  const getTotals = () => {
    let totals = { subtotal: 0, couponSavings: 0, tax: 0, total: 0 };

    cartItems.forEach((item) => {
      const itemPrice = parseFloat(item.price) || 0;
      const itemQuantity = parseInt(item.numInCart) || 0;
      totals.subtotal += itemPrice * itemQuantity;
    });

    appliedCoupons.forEach((coupon) => {
      const couponSavings = parseFloat(coupon.dollarsSaved) || 0;
      totals.couponSavings += couponSavings;
    });

    let subtotalAfterCoupons = totals.subtotal - totals.couponSavings;
    totals.tax = subtotalAfterCoupons * 0.14;

    totals.total = subtotalAfterCoupons + totals.tax;

    Object.keys(totals).forEach((key) => {
      totals[key] = isNaN(totals[key]) ? 0 : totals[key];
    });

    return totals;
  };

  const handleProceedToCheckout = async () => {
    let isStockAvailable = true;
    let nextOutOfStockItems = [];

    for (const item of cartItems) {
      const inventory = getInventoryForVariety(
        item.title,
        storeData,
        item.size,
      );
      if (item.numInCart > inventory) {
        isStockAvailable = false;
        const itemWithInventory = { ...item, actualInventory: inventory };
        nextOutOfStockItems.push(itemWithInventory);
      }
    }

    if (!isStockAvailable) {
      showModal(nextOutOfStockItems);
    } else {
      navigateToCheckout();
    }
  };

  const applyCoupon = async () => {
    if (couponInput === "") {
      return;
    }
    try {
      const couponData = await lookupCoupon(couponInput.trim());
      const matchedCoupon = couponData ? mapCouponFromSheet(couponData) : null;
      if (matchedCoupon) {
        if (isCouponValidForCart(cartItems, matchedCoupon.whenBuying)) {
          if (
            !appliedCoupons.find((coupon) => coupon.code === matchedCoupon.code)
          ) {
            dispatch(changeAppliedCoupon([...appliedCoupons, matchedCoupon]));
          } else {
            setCouponMessage("Coupon already applied.");
          }
        } else {
          setCouponMessage("Coupon conditions not met.");
        }
      } else {
        setCouponMessage("No coupon found");
      }
    } catch (error) {
      setCouponMessage("No coupon found");
    }
    setCouponInput("");
  };

  const handleItemRemove = (product) => {
    dispatch(removeFromCart({ title: product.title, size: product.size }));
  };

  const showModal = (itemsWithInventory) => {
    setOutOfStockItems(itemsWithInventory);
    setModalVisible(true);
  };

  const navigateToCheckout = () => {
    navigate("/store/checkout");
  };

  const handleQuantityChange = (title, size, value) => {
    const newQuantity = parseInt(value, 10);
    if (!isNaN(newQuantity) && newQuantity > 0) {
      dispatch(updateCartItemQuantity({ title, size, newQuantity }));
    }
  };

  const getTotalItemCount = () => {
    return cartItems.reduce((total, item) => total + item.numInCart, 0);
  };

  const handleImageError = (e) => {
    e.target.src = storeImageFallback();
  };

  const handleCouponChange = (e) => {
    setCouponInput(e.target.value);
  };

  const displayInvalidCouponMessage = () => {
    setTimeout(() => {
      setCouponMessage("");
    }, 3000);
  };

  const removeCoupon = (couponCode) => {
    dispatch(
      changeAppliedCoupon(
        appliedCoupons.filter((coupon) => coupon.code !== couponCode),
      ),
    );
  };

  return (
    <div className="cart-container">
      <div className="cart-title-container">
        <h1>Your cart</h1>
        <Link to="/store" className="store-back-link">
          <FontAwesomeIcon icon={faArrowLeft} />
          Return to shop
        </Link>
      </div>

      {storeDataStatus === "failed" ? (
        <StoreDataUnavailable />
      ) : cartItems.length === 0 ? (
        <div className="empty-cart">
          <p>Your cart is empty.</p>
          <Button onClick={() => navigate("/store")}>
            Back to the catalog
          </Button>
        </div>
      ) : (
        <div className="cart-content-container">
          <div className="items-in-cart-container">
            {cartItems.map((item) => (
              <div className="cart-card" key={item.key}>
                <div className="cart-image-container">
                  <img
                    src={storeImageSrc(item.imagePath)}
                    alt={item.title}
                    onError={handleImageError}
                  />
                </div>
                <div className="cart-info-container">
                  <div className="cart-card-top">
                    <div className="cart-item-title">
                      <p>{item.title}</p>
                      {item.size && <p className="size">Size: {item.size}</p>}
                      <p className="cart-line-price">
                        {formatCurrency(item.price * item.numInCart)}
                      </p>
                      {item.numInCart > 1 && (
                        <p className="cart-unit-price">
                          {formatCurrency(item.price)} each
                        </p>
                      )}
                    </div>
                    <div className="num-items-container">
                      <button
                        type="button"
                        className="quantity-btn"
                        aria-label={`Decrease quantity of ${item.title}`}
                        onClick={() =>
                          handleQuantityChange(
                            item.title,
                            item.size,
                            item.numInCart - 1,
                          )
                        }
                        disabled={item.numInCart <= 1}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        value={item.numInCart}
                        aria-label={`Quantity of ${item.title}`}
                        onChange={(e) =>
                          handleQuantityChange(
                            item.title,
                            item.size,
                            e.target.value,
                          )
                        }
                        min="1"
                      />
                      <button
                        type="button"
                        className="quantity-btn"
                        aria-label={`Increase quantity of ${item.title}`}
                        onClick={() =>
                          handleQuantityChange(
                            item.title,
                            item.size,
                            item.numInCart + 1,
                          )
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-card-bot">
                    <button
                      type="button"
                      className="cart-remove"
                      onClick={() => handleItemRemove(item)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="order-summary-container">
            <div className="order-summary-title-container">
              <h2>Order Summary</h2>
              <p>{getTotalItemCount()} Items</p>
            </div>
            <div className="order-financial-info">
              <div>
                <h3>Subtotal:</h3>{" "}
                <span>
                  <h3>{formatCurrency(getTotals().subtotal)}</h3>
                </span>
              </div>
              {appliedCoupons.map((coupon) => (
                <div key={coupon.code} className="conditional-coupon">
                  <h3>{coupon.code}</h3>
                  {coupon.dollarsSaved > 0 && (
                    <span>
                      <h3>- {formatCurrency(coupon.dollarsSaved)}</h3>
                    </span>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => removeCoupon(coupon.code)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <div>
                <h3>Tax (14%):</h3>{" "}
                <span>
                  <h3>{formatCurrency(getTotals().tax)}</h3>
                </span>
              </div>
              <div className="total">
                <h2>Total: </h2>{" "}
                <span>
                  <h2>{formatCurrency(getTotals().total)}</h2>
                </span>
              </div>
              <p>**Credit card payments are subject to a 3% surcharge</p>
              <p className="cart-pickup-note">
                Pickup is in May. Choose a location at checkout.
              </p>
            </div>
            <div className="coupon-container">
              <label className="visually-hidden" htmlFor="coupon-input">
                Coupon code
              </label>
              <input
                id="coupon-input"
                placeholder="Coupon Code"
                name="Coupon"
                value={couponInput}
                onChange={handleCouponChange}
              />
              {couponMessage !== "" && (
                <p className="invalid-coupon-message">{couponMessage}</p>
              )}
              <Button
                className="apply-coupon-btn"
                variant="secondary"
                onClick={applyCoupon}
              >
                Apply
              </Button>
            </div>

            <Button onClick={handleProceedToCheckout}>
              Proceed to Checkout
            </Button>
          </div>
        </div>
      )}
      {modalVisible && (
        <MissingInventoryModal
          items={outOfStockItems}
          onClose={() => setModalVisible(false)}
        />
      )}
    </div>
  );
};

export default Cart;
