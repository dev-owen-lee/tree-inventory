import { faFacebook, faFacebookF } from "@fortawesome/free-brands-svg-icons";
import {
  faBars,
  faCartShopping,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { forwardRef, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { changeTab } from "../__redux/slices/AppSlice";
import { MGLogo } from "../pages/Hero/Hero";
import "./header.scss";
import { getEvents, peekPublicEvents } from "./api/api";

const Header = forwardRef((props, ref) => {
  const TabNames = {
    Store: "Store",
    Services: "Services",
    Events: "Events",
    "About Us": "About Us",
  };
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [logoPosition, setLogoPosition] = useState("stacked");
  const [isScrolled, setIsScrolled] = useState(false);
  const dispatch = useDispatch();
  const currentTab = useSelector((state) => state.appSlice.tabSelected);
  const numItemsInCart = useSelector(
    (state) => state.storeSlice.numItemsInCart,
  );
  const location = useLocation();
  const [showEvents, setShowEvents] = useState(() => {
    const cached = peekPublicEvents();
    return cached !== undefined && cached.length > 0;
  });
  const showHeaderCart = location.pathname !== "/admin";

  const checkForEvents = async () => {
    const events = await getEvents();
    setShowEvents(Array.isArray(events) && events.length > 0);
  };
  useEffect(() => {
    checkForEvents();
  }, []);

  useEffect(() => {
    const SCROLL_THRESHOLD_VH = 30;
    const handleScroll = () => {
      const threshold = window.innerHeight * (SCROLL_THRESHOLD_VH / 100);
      setIsScrolled(window.scrollY > threshold);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setLogoPosition(window.innerWidth > 1100 ? "front" : "stacked");
    };

    // Set initial position
    handleResize();

    // Add event listener
    window.addEventListener("resize", handleResize);

    // Cleanup
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleLinkChange = (newLink) => {
    dispatch(changeTab(newLink));
    setIsSidebarOpen(!isSidebarOpen);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <header ref={ref} className={`header ${isScrolled ? "scrolled" : ""}`}>
        <div className="header-content">
          <Link
            to="/"
            onClick={() => {
              dispatch(changeTab(undefined));
              window.scrollTo(0, 0);
            }}
          >
            <MGLogo logoPosition="stacked" />
          </Link>
          <div
            className={`links-container fade-in ${isSidebarOpen ? "mobile-open" : ""}`}
          >
            <div className="close-icon" onClick={toggleSidebar}>
              <FontAwesomeIcon icon={faTimes} />
            </div>
            <div className="mobile-menu-intro">
              <Link
                to="/"
                className="mobile-menu-logo"
                onClick={() => {
                  dispatch(changeTab(undefined));
                  setIsSidebarOpen(false);
                  window.scrollTo(0, 0);
                }}
              >
                <MGLogo logoPosition="stacked" />
              </Link>
              <p className="mobile-menu-tagline">
                Nut trees, berries, and food resilience for our communities.
              </p>
              <Link
                to="/donate"
                className="mobile-menu-donate"
                onClick={() => setIsSidebarOpen(false)}
              >
                Donate
              </Link>
            </div>
            <Link
              to="/store"
              className={`header-link ${currentTab === TabNames.Store ? `active` : ``}`}
            >
              <h2 onClick={() => handleLinkChange(TabNames.Store)}>Store</h2>
            </Link>
            <Link
              to="/services"
              className={`header-link ${
                currentTab === TabNames.Services ? `active` : ``
              }`}
            >
              <h2 onClick={() => handleLinkChange(TabNames.Services)}>
                Rentals
              </h2>
            </Link>

            {showEvents && (
              <Link
                to="/events"
                className={`header-link ${
                  currentTab === TabNames.Events ? `active` : ``
                }`}
              >
                <h2 onClick={() => handleLinkChange(TabNames.Events)}>
                  Events
                </h2>
              </Link>
            )}
            <Link
              to="/about"
              className={`header-link ${
                currentTab === TabNames["About Us"] ? `active` : ``
              }`}
            >
              <h2 onClick={() => handleLinkChange(TabNames["About Us"])}>
                About Us
              </h2>
            </Link>
            <a
              className="header-facebook"
              href="https://www.facebook.com/people/Maple-Grove-Permaculture/100037322333641/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <FontAwesomeIcon icon={faFacebook} />
            </a>
          </div>
          <div className="header-actions">
            {showHeaderCart && (
              <Link
                to="/store/review-cart"
                className="header-cart"
                aria-label={`Cart, ${numItemsInCart} ${
                  numItemsInCart === 1 ? "item" : "items"
                }`}
              >
                <FontAwesomeIcon icon={faCartShopping} />
                <span className="header-cart-label">Cart</span>
                <span className="header-cart-count">{numItemsInCart}</span>
              </Link>
            )}
            <div className="hamburger-icon" onClick={toggleSidebar}>
              <FontAwesomeIcon icon={faBars} />
            </div>
          </div>
        </div>
      </header>
      {/* Mobile backdrop overlay */}
      {isSidebarOpen && (
        <div className="mobile-backdrop" onClick={toggleSidebar} />
      )}
    </>
  );
});

export default Header;
