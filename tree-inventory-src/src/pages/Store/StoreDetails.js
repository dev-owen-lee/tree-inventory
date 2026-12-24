import { useId, useState } from "react";
import { useSelector } from "react-redux";
import "./storeDetails.scss";
import Button from "components/Button/Button";

function StoreDetails({ includeSales = true, className = "" }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const validCoupons = useSelector((state) => state.storeSlice.validCoupons);
  const pickupLocations = useSelector(
    (state) => state.storeSlice.pickupLocations || [],
  );
  const advertisedCoupons = validCoupons.filter(
    (coupon) => coupon.isAdvertised === "TRUE",
  );
  const showSales = includeSales && advertisedCoupons.length > 0;

  return (
    <div className={`store-details ${className}`}>
      <button
        type="button"
        className="store-details-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="store-details-toggle-label">
          Pickup, Guarantee, and Sale Details
        </span>
        <span className="store-details-toggle-icon" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="store-details-panel">
          <section>
            <h2>Our Guarantee</h2>
            <p>
              If you take a picture of the purchased plant in the ground with
              mulch (including a stake over 2ft tall) and send it to us within
              24hrs of receiving your order, we will guarantee its survival and
              give you a replacement or full refund for any that die within the
              first month.
            </p>
          </section>
          <section>
            <h2>Spring 2026 Pickup</h2>
            <p>
              The purchase of all items in this store are for pickup in May
              2026. Preordering for spring pick up is now live!
            </p>
          </section>
          <section>
            <h2>Pickup Locations</h2>
            {pickupLocations.length === 0 ? (
              <p>Pickup locations will appear here once they are posted.</p>
            ) : (
              <ul className="store-details-locations">
                {pickupLocations.map((location, index) => (
                  <li key={`${location.LOCATION}-${index}`}>
                    <strong>{location.LOCATION}</strong>
                    <span>
                      {location.DATE}
                      {location.DATE && location.TIME ? ", " : ""}
                      {location.TIME}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default StoreDetails;
