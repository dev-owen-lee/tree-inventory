import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./hero.scss";
// import groveDome from "../../assets/images/grove-dome.png";
import { useDispatch } from "react-redux";
import { changeTab } from "../../__redux/slices/AppSlice";
import berryIcon from "../../assets/images/berryIcon.png";
import droveDrone from "../../assets/images/mg-drone-img.JPG";
import Button from "../../components/Button/Button";

export function MGLogo({ logoPosition, handleClick = () => { } }) {
  //can be front or middle or stacked
  return (
    <div className="MGLogo" onClick={handleClick}>
      {logoPosition !== "stacked" && (
        <>
          {logoPosition === "front" ? (
            <>
              <img className="__logo" alt="maple grove logo" src={berryIcon} />
              <h2>Maple Grove</h2>
            </>
          ) : (
            <>
              <h2>Maple Grove</h2>
              <img className="__logo" alt="maple grove logo" src={berryIcon} />
            </>
          )}

          <h2>
            <span>Permaculture</span>
          </h2>
        </>
      )}
      {logoPosition === "stacked" && (
        <div className="stacked-logo">
          <img className="__logo" alt="maple grove logo" src={berryIcon} />
          <div>
            <h2>Maple Grove</h2>
            <h2>
              <span>Permaculture</span>
            </h2>
          </div>
        </div>
      )}
    </div>
  );
}

function Hero() {
  // const [divHeight, setDivHeight] = useState("80vh"); // Default height
  const navigate = useNavigate();
  const dispatch = useDispatch();
  // useEffect(() => {
  //   const handleResize = () => {
  //     const screenWidth = window.innerWidth;
  //     if (screenWidth <= 1000) {
  //       setDivHeight("50vh");
  //     } else {
  //       const height = 50 + 30 * ((screenWidth - 1000) / 600);
  //       setDivHeight(`${Math.min(height, 80)}vh`);
  //     }
  //   };

  //   // Set the initial height
  //   handleResize();

  //   // Add event listener
  //   window.addEventListener("resize", handleResize);

  //   // Cleanup function
  //   return () => {
  //     window.removeEventListener("resize", handleResize);
  //   };
  // }, []);

  const handleLinkClick = (linkName) => {
    dispatch(changeTab(linkName));
    switch (linkName) {
      case "Store":
        navigate("/store");
        break;
      case "Events":
        navigate("/events");
        break;
      case "About Us":
        navigate("/about");
        break;
      case "Services":
        navigate("/services");
        break;
      default:
        navigate("/store");
    }
  };
  return (
    <div className="Hero">
      <img className="__hero" src={droveDrone} alt="hero"></img>
      <div className="hero-top">
        <div className="hero-content-container">
          <MGLogo logoPosition="stacked" />
          <div className="hero-text-container">
            <p className="intro-paragraph">
              Welcome! Our tree and perennial sales for spring pick-up are now
              in full swing. With limited inventory, we encourage you to visit
              our store soon to prepare for the spring 2026 season. <br />
              <br /> Our Earth & Aircrete Dome Home is now available for booking
              along with several other unique retreat spaces.
            </p>
          </div>
          <div className="cta-buttons">
            <Button onClick={() => handleLinkClick("Store")}>
              Check our Shop
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleLinkClick("Services")}
            >
              Book a Retreat
            </Button>
          </div>
        </div>
      </div>
      {/* <div className="hero-bot">
        <div className="hero-buttons-container">
          <div className="hero-link-row">
            <div
              className="link-button"
              onClick={() => handleLinkClick("Store")}
            >
              <img
                className="link-button-img"
                src={storeButton}
                alt="Store Button"
              />
              <div className="text-overlay">Store</div>
            </div>
            <div
              className="link-button"
              onClick={() => handleLinkClick("Services")}
            >
              <img
                className="link-button-img"
                src={servicesButton}
                alt="Services Button"
              />
              <div className="text-overlay">Stay With Us</div>
            </div>

            <div
              className="link-button"
              onClick={() => handleLinkClick("About Us")}
            >
              <img
                className="link-button-img"
                src={aboutButton}
                alt="About Button"
              />
              <div className="text-overlay">About Us</div>
            </div>
          </div>
        </div>
      </div> */}
    </div>
  );
}

export default Hero;
