import { faBars, faTimes } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { forwardRef, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { changeTab } from "../__redux/slices/AppSlice";
import { MGLogo } from "../pages/Hero/Hero";
import "./header.scss";
import facebookIcon from "../assets/icons/facebook.svg";

const Header = forwardRef((props, ref) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [logoPosition, setLogoPosition] = useState("stacked");
  const dispatch = useDispatch();
  const currentTab = useSelector((state) => state.appSlice.tabSelected);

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
      <header ref={ref} className="header ">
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
            className={`links-container fade-in ${isSidebarOpen ? "active" : ""}`}
          >
            <div className="close-icon" onClick={toggleSidebar}>
              <FontAwesomeIcon icon={faTimes} />
            </div>
            <Link
              to="/store"
              className={`header-link ${currentTab === "Store" ? `active` : ``}`}
            >
              <h2 onClick={() => handleLinkChange("Store")}>Store</h2>
            </Link>
            <Link
              to="/services"
              className={`header-link ${
                currentTab === "Services" ? `active` : ``
              }`}
            >
              <h2 onClick={() => handleLinkChange("Services")}>Rentals</h2>
            </Link>

            <Link
              to="/about"
              className={`header-link ${
                currentTab === "About Us" ? `active` : ``
              }`}
            >
              <h2 onClick={() => handleLinkChange("About Us")}>About Us</h2>
            </Link>
            <a
              href="https://www.facebook.com/people/Maple-Grove-Permaculture/100037322333641/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img src={facebookIcon} alt="facebook icon" />
            </a>
          </div>
          <div className="hamburger-icon" onClick={toggleSidebar}>
            <FontAwesomeIcon icon={faBars} />
          </div>
        </div>
      </header>
      {/* Mobile backdrop overlay */}
      {isSidebarOpen && (
        <div 
          className="mobile-backdrop" 
          onClick={toggleSidebar}
        />
      )}
    </>
  );
});

export default Header;
