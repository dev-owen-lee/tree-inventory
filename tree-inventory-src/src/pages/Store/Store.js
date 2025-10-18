import { useState, useEffect, useRef } from "react";
import "./store.scss";
import { useSelector } from "react-redux";
import { Routes, Route, Outlet } from "react-router-dom";
import storeHero from "../../assets/images/store-hero.png";
import Cart from "./Cart";
import Shopping from "./Shopping";
import Checkout from "./Checkout";
import ThankYou from "./ThankYou";
import Loader from "../../components/Loader";

function Store() {
  const isMobile = useSelector((state) => state.appSlice.isMobile);
  const guaranteeRef = useRef(null);
  const salesRef = useRef(null);
  const pickupRef = useRef(null);
  const [activeSections, setActiveSections] = useState([]);
  const [heroImageLoading, setHeroImageLoading] = useState(true);

  // FROM GOOGLE SHEETS
  //~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  const validCoupons = useSelector((state) => state.storeSlice.validCoupons);
  const storeData = useSelector((state) => state.storeSlice.googleSheetData);
  const status = useSelector((state) => state.storeSlice.status);

  const hasAdvertisedCoupons = validCoupons.some(
    (coupon) => coupon.isAdvertised === "TRUE"
  );

  //Open sales section if there are advertised coupons
  useEffect(() => {
    if (hasAdvertisedCoupons && !activeSections.includes("sales")) {
      setActiveSections((prev) => [...prev, "sales"]);
    }
  }, [hasAdvertisedCoupons, activeSections]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHeroImageLoading(false);
    img.src = storeHero;

    // In case the image is already cached and the load event has fired
    // before the event handler was attached.
    if (img.complete) {
      setHeroImageLoading(false);
    }
  }, []);

  //END OF FROM GOOGLE SHEETS
  //~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  // Function to toggle accordion sections
  const toggleSection = (section) => {
    if (activeSections.includes(section)) {
      setActiveSections(activeSections.filter((s) => s !== section));
    } else {
      setActiveSections([...activeSections, section]);
    }
  };

  const renderAdvertisedCoupons = () => {
    return validCoupons
      .filter((coupon) => coupon.isAdvertised === "TRUE")
      .map((validCoupon, index) => (
        <li key={index}>
          <strong>{validCoupon.code}</strong> - {validCoupon.description}
        </li>
      ));
  };

  return (
    <div className="content-container">
      {heroImageLoading && <Loader />}
      <div className="store-hero-container">
        <div className="store-title-container">
          <h2>Welcome to</h2>
          <h1 className="store-title">Our Store</h1>
        </div>
        <div className="hero-content-container">
          <div className="store-text-container">
            <p className="store-subtitle">
              We are thrilled to assist you in planting trees and perennials
              that will nourish you and your loved ones, contributing to the
              food resiliency of our community!
            </p>
            {isMobile && (
              <div className="inline-store-hero-img">
                <img
                  className="__store-hero"
                  src={storeHero}
                  alt="Store main"
                />
              </div>
            )}
            <div className="accordion">
              {hasAdvertisedCoupons && (
                <div className="accordion-item">
                  <span
                    className="accordion-header"
                    onClick={() => toggleSection("sales")}
                  >
                    <span>Current Sales</span>
                    <span className="accordion-icon">
                      {activeSections.includes("sales") ? "−" : "+"}
                    </span>
                  </span>
                  <div
                    ref={salesRef}
                    className={`accordion-content ${
                      activeSections.includes("sales") ? "open" : ""
                    }`}
                    style={{
                      maxHeight:
                        activeSections.includes("sales") && salesRef.current
                          ? `${salesRef.current.scrollHeight}px`
                          : "0",
                    }}
                  >
                    <p>Input these coupon codes at checkout!</p>
                    <ul>{renderAdvertisedCoupons()}</ul>
                  </div>
                </div>
              )}

              {/* Our Guarantee Section */}
              <div className="accordion-item">
                <span
                  className="accordion-header"
                  onClick={() => toggleSection("guarantee")}
                >
                  <span>Our Guarantee</span>
                  <span className="accordion-icon">
                    {activeSections.includes("guarantee") ? "−" : "+"}
                  </span>
                </span>
                <div
                  ref={guaranteeRef}
                  className={`accordion-content ${
                    activeSections.includes("guarantee") ? "open" : ""
                  }`}
                  style={{
                    maxHeight:
                      activeSections.includes("guarantee") &&
                      guaranteeRef.current
                        ? `${guaranteeRef.current.scrollHeight}px`
                        : "0",
                  }}
                >
                  <p>
                    If you take a picture of the purchased plant in the ground
                    with mulch (including a stake over 2ft tall) and send it to
                    us within 24hrs of receiving your order, we will guarantee
                    its survival and give you a replacement or full refund for
                    any that die within the first month.
                  </p>
                </div>
              </div>
              <div className="accordion-item">
                <span
                  className="accordion-header"
                  onClick={() => toggleSection("pickup")}
                >
                  <span>Fall Pickup</span>
                  <span className="accordion-icon">
                    {activeSections.includes("pickup") ? "−" : "+"}
                  </span>
                </span>
                <div
                  ref={pickupRef}
                  className={`accordion-content ${
                    activeSections.includes("pickup") ? "open" : ""
                  }`}
                  style={{
                    maxHeight:
                      activeSections.includes("pickup") && pickupRef.current
                        ? `${pickupRef.current.scrollHeight}px`
                        : "0",
                  }}
                >
                  <p>
                    The purchase of all items in this store are for pickup in
                    November 2025. Preordering for spring pick up starts
                    December.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {!isMobile && (
            <div className="store-hero-right">
              <img className="__store-hero" src={storeHero} alt="Store main" />
              <div className="sale-banner">
                <h2>Pre Order Sale</h2>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="store-content-container">
        <Routes>
          <Route index element={<Shopping storeData={storeData} />} />
          <Route path="review-cart" element={<Cart />} />
          <Route path="thank-you" element={<ThankYou />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="*" element={<Outlet />} />
        </Routes>
      </div>
    </div>
  );
}

export default Store;
