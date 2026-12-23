import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "../../components/Button/Button";
import "./cart.scss";

import { useNavigate } from "react-router-dom";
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

const Cart = ({}) => {
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.storeSlice.cartContents);
  const { storeData } = useSelector((state) => ({
    storeData: state.storeSlice.googleSheetData,
  }));
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupons, setAppliedCoupons] = useState([]);
  const [couponMessage, setCouponMessage] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [outOfStockItems, setOutOfStockItems] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    setAppliedCoupons([]);
  }, [cartItems]);

  useEffect(() => {
    applyCoupon();
  }, [cartItems]);

  useEffect(() => {
    dispatch(changeAppliedCoupon(appliedCoupons)); // Make sure the reducer accepts an array now
  }, [appliedCoupons]);

  // avoid memory leaks or state updates on an unmounted component
  useEffect(() => {
    return () => {
      clearTimeout(displayInvalidCouponMessage);
    };
  }, []);

  useEffect(() => {
    displayInvalidCouponMessage();
  }, [couponMessage]);

  // get the totals for items in the cart
  const getTotals = () => {
    let totals = { subtotal: 0, couponSavings: 0, tax: 0, total: 0 };

    // Calculate the subtotal from the cart items
    cartItems.forEach((item) => {
      const itemPrice = parseFloat(item.price) || 0;
      const itemQuantity = parseInt(item.numInCart) || 0;
      totals.subtotal += itemPrice * itemQuantity;
    });

    // Calculate the total coupon savings
    appliedCoupons.forEach((coupon) => {
      const couponSavings = parseFloat(coupon.dollarsSaved) || 0;
      totals.couponSavings += couponSavings;
    });

    // Calculate tax (14% on subtotal after coupons)
    let subtotalAfterCoupons = totals.subtotal - totals.couponSavings;
    totals.tax = subtotalAfterCoupons * 0.14; // 14% tax rate for Nova Scotia

    // Calculate the final total: subtotal - coupons + tax
    totals.total = subtotalAfterCoupons + totals.tax;

    // Ensure all values are valid numbers
    Object.keys(totals).forEach((key) => {
      totals[key] = isNaN(totals[key]) ? 0 : totals[key];
    });

    return totals;
  };

  // check the inventory for each item in the cart - do we have what they are trying to buy
  const handleProceedToCheckout = async () => {
    let isStockAvailable = true;
    let outOfStockItems = [];

    // Step 2: Check each item in the cart against inventory
    for (const item of cartItems) {
      const inventory = getInventoryForVariety(
        item.title,
        storeData,
        item.size,
      );
      if (item.numInCart > inventory) {
        isStockAvailable = false;
        const itemWithInventory = { ...item, actualInventory: inventory };
        outOfStockItems.push(itemWithInventory);
      }
    }

    // Step 3: Display modal if there are out-of-stock items
    if (!isStockAvailable) {
      showModal(outOfStockItems);
    } else {
      // Step 4: Navigate to checkout if all items are in stock
      navigateToCheckout();
    }
  };

  // Iterates over each condition in whenBuying, when a condition is met then the item is removed from the cart
  const isCouponValid = (cartItemTitles, whenBuying) => {
    let remainingCartTitles = [...cartItemTitles];

    return whenBuying.every((conditionGroup) => {
      const conditionMet = conditionGroup.some((item) => {
        const index = remainingCartTitles.indexOf(item);
        if (index > -1) {
          // Remove the used item from the remaining cart titles
          remainingCartTitles.splice(index, 1);
          return true;
        }
        return false;
      });
      return conditionMet;
    });
  };

  const applyCoupon = async () => {
    if (couponInput === "") {
      return;
    }
    const couponData = await lookupCoupon(couponInput.trim());
    const matchedCoupon = couponData ? mapCouponFromSheet(couponData) : null;
    if (matchedCoupon) {
      let cartItemTitles = cartItems.flatMap((item) =>
        Array(item.numInCart).fill(item.title),
      );
      // check if the coupon is valid
      if (isCouponValid(cartItemTitles, matchedCoupon.whenBuying)) {
        // check if the coupon is already applied
        if (
          !appliedCoupons.find((coupon) => coupon.code === matchedCoupon.code)
        ) {
          setAppliedCoupons([...appliedCoupons, matchedCoupon]); // Add to the list of applied coupons
        } else {
          setCouponMessage("Coupon already applied.");
        }
      } else {
        setCouponMessage("Coupon conditions not met.");
      }
      // If coupon is not valid then display "Coupon Invalid"
    } else {
      setCouponMessage("No coupon found");
    }
    setCouponInput(""); // Clear the input regardless of the outcome
  };

  // ~~~~~~~~~~~~~~~~~ HELPER FUNCTIONS

  const handleItemRemove = (product) => {
    dispatch(removeFromCart({ title: product.title, size: product.size }));
  };

  const showModal = (itemsWithInventory) => {
    setOutOfStockItems(itemsWithInventory);
    setModalVisible(true);
  };

  const navigateToCheckout = () => {
    navigate("/store/checkout", { state: { appliedCoupons } });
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
    e.target.src = "../store-images/rootstock.png";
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
    setAppliedCoupons(
      appliedCoupons.filter((coupon) => coupon.code !== couponCode),
    );
  };

  return (
    <div className="cart-container">
      <div className="cart-title-container">
        <Button onClick={() => navigate("/store")}>Return to Shop</Button>
        <h2>
          Your garden is going to be <span>stunning!</span>
        </h2>
      </div>
      <div className="cart-content-container">
        <div className="items-in-cart-container">
          {cartItems.length === 0 && (
            <p className="default-msg">
              Looks like you dont have any items in your cart yet
            </p>
          )}
          {cartItems.map((item) => (
            <div className="cart-card" key={item.key}>
              <div className="cart-image-container">
                <img
                  src={"." + item.imagePath}
                  alt={item.title}
                  onError={handleImageError}
                />
              </div>
              <div className="cart-info-container">
                <div className="cart-card-top">
                  <div className="cart-item-title">
                    <p>{item.title}</p>
                    {item.size && <h3 className="size">Size: {item.size}</h3>}
                  </div>
                  <div className="num-items-container">
                    <input
                      type="number"
                      value={item.numInCart}
                      onChange={(e) =>
                        handleQuantityChange(
                          item.title,
                          item.size,
                          e.target.value,
                        )
                      }
                      min="0"
                    />
                    <p>${item.price}</p>
                  </div>
                </div>
                <div className="cart-card-bot">
                  <Button
                    variant="secondary"
                    onClick={() => handleItemRemove(item)}
                  >
                    Remove
                  </Button>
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
            {appliedCoupons.map((coupon, index) => (
              <div key={index} className="conditional-coupon">
                <h3>{coupon.code}</h3>
                {coupon.dollarsSaved > 0 && (
                  <span>
                    <h3>- {formatCurrency(coupon.dollarsSaved)}</h3>
                  </span>
                )}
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
          </div>
          <div className="coupon-container">
            <input
              id="coupon-input"
              placeholder="Coupon Code"
              name="Coupon"
              value={couponInput}
              onChange={handleCouponChange}
              required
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

          <div>
            {cartItems.length <= 0 ? (
              <div></div>
            ) : (
              <Button onClick={handleProceedToCheckout}>
                Proceed to Checkout
              </Button>
            )}
          </div>
        </div>
      </div>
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
