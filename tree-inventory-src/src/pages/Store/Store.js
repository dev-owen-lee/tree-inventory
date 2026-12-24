import { useSelector } from "react-redux";
import { Route, Routes } from "react-router-dom";
import storeHero from "../../assets/images/store-hero.png";
import Cart from "./Cart";
import Checkout from "./Checkout";
import Shopping from "./Shopping";
import StoreDetails from "./StoreDetails";
import ThankYou from "./ThankYou";
import StoreDataUnavailable from "./StoreDataUnavailable";
import "./store.scss";

function CatalogPage() {
  const storeData = useSelector((state) => state.storeSlice.googleSheetData);
  const storeDataStatus = useSelector(
    (state) => state.storeSlice.storeDataStatus,
  );
  const validCoupons = useSelector((state) => state.storeSlice.validCoupons);
  const advertisedCoupons = validCoupons.filter(
    (coupon) => coupon.isAdvertised === "TRUE",
  );

  return (
    <div className="store-page ">
      <header className="store-header">
        <div className="store-header-copy">
          <div className="store-header-title">
            <h3>Preorder for May Pickup</h3>
            <h1>Welcome to our Store</h1>
          </div>
          <p>
            We are thrilled to assist you in planting trees and perennials that
            will nourish you and your loved ones, contributing to the food
            resiliency of our communities!
            <br /> <br />
            We offer a wide selection of locally grown nut trees and berry
            bushes from Nova Scotia, along with fruit trees sourced from
            Ontario. Order now for May pickup!
          </p>
          {advertisedCoupons.length > 0 && (
            <div className="store-sales-strip" aria-label="Current sales">
              <p className="store-sales-label">Current Sales</p>
              <ul>
                {advertisedCoupons.map((coupon) => (
                  <li key={coupon.code}>
                    <strong>{coupon.code}</strong>
                    <span>{coupon.description}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <img
          className="store-header-photo"
          src={storeHero}
          alt="Maple Grove plants ready for pickup"
        />
        <div className="store-header-lower">
          <StoreDetails />
        </div>
      </header>

      {storeDataStatus === "failed" ? (
        <StoreDataUnavailable />
      ) : storeDataStatus !== "succeeded" ? (
        <p className="store-catalog-loading">Loading catalog…</p>
      ) : (
        <Shopping storeData={storeData} />
      )}
    </div>
  );
}

function StoreFlowPage({ children }) {
  return (
    <div className="store-page store-page--flow">
      {children}
      <StoreDetails />
    </div>
  );
}

function Store() {
  return (
    <Routes>
      <Route index element={<CatalogPage />} />
      <Route
        path="review-cart"
        element={
          <StoreFlowPage>
            <Cart />
          </StoreFlowPage>
        }
      />
      <Route
        path="checkout"
        element={
          <StoreFlowPage>
            <Checkout />
          </StoreFlowPage>
        }
      />
      <Route path="thank-you" element={<ThankYou />} />
    </Routes>
  );
}

export default Store;
