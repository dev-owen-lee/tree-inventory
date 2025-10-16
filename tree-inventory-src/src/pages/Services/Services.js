import servicesHero from "../../assets/images/services-hero.png";
import "./services.scss";
import { useSelector } from "react-redux";
import { domeImages, yurtImages, busImages, cabinImages } from "./RentalImages";
import Carousel from "../../components/Carousel";
import { Link } from "react-scroll";
import BookingCalendar from "./components/BookingCalendar";
import Button from "../../components/Button/Button";
import { getAdminSettings } from "../../components/api/api";
import { useState, useEffect } from "react";

// Reusable RentalContainer component
const RentalContainer = ({ rental, isMobile, bookingBounds }) => {
  const {
    id,
    title,
    price,
    description,
    images,
    hasCalendar,
    calendarProps,
    buttonProps,
  } = rental;
  if (rental.title === "Forest Yurt") {
    return null;
  }
  bookingBounds.MAX_FUTURE_DAYS = 100;
  return (
    <div id={id} className={"rental-container"}>
      <Carousel images={images} fixedSize={false} />

      <div className="rental-details">
        <div className="rental-description">
          <h1>{title}</h1>
          {price && (
            <strong>
              Price:
              <br /> <span>{price}</span>
            </strong>
          )}
          <p>{description}</p>
          {buttonProps && (
            <Button onClick={buttonProps.onClick}>{buttonProps.text}</Button>
          )}
        </div>
        <div className="rental-calendar">
          {hasCalendar ? (
            <BookingCalendar {...calendarProps} bookingBounds={bookingBounds} />
          ) : (
            <div className="contact-section">
              <h3>Contact Us</h3>
              <p className="contact-email">maplegrovepermaculture@gmail.com</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function Services() {
  const handleLinkClick = (url) => {
    window.open(url, "_blank", "noopener, noreferrer");
  };
  const isMobile = useSelector((state) => state.appSlice.isMobile);
  const [bookingBounds, setBookingBounds] = useState({
    MAX_FUTURE_DAYS: 60,
    MAX_BOOKING_DURATION: 5,
  });

  // Fetch booking bounds on component mount
  useEffect(() => {
    const fetchBookingBounds = async () => {
      try {
        const adminBookingBounds = await getAdminSettings();
        if (adminBookingBounds && adminBookingBounds.length >= 2) {
          setBookingBounds({
            MAX_FUTURE_DAYS: parseInt(adminBookingBounds[0].value) || 60,
            MAX_BOOKING_DURATION: parseInt(adminBookingBounds[1].value) || 5,
          });
        }
      } catch (error) {
        console.error("Error fetching booking bounds:", error);
      }
    };

    fetchBookingBounds();
  }, []);

  // Rental data map
  const rentals = [
    {
      id: "dome",
      title: "Earth and Aircrete Dome Home",
      price: "$40 Minimum + Pay-What-Feels-Right",
      description:
        "Creative, charming, and cozy, this dome is constructed from aircrete and finished with clay plaster and a natural earthen floor. Equipped with all essentials for cooking, staying cozy, and sleeping deeply, it's situated close to trails for hiking and skiing that meander towards rivers and cliffs. A wood stove provides warmth, while an external composting toilet is located 15 yards outside.",
      images: domeImages,
      hasCalendar: true,
      calendarProps: {
        propertyType: "Dome",
        calendarId: process.env.REACT_APP_DOME_CALENDAR_ID,
      },
      buttonProps: {
        onClick: () =>
          handleLinkClick(
            "https://www.airbnb.ca/rooms/1041725069586524761?locale=en&_set_bev_on_new_domain=1706701673_OTUzYTdkNDcxZTA3&source_impression_id=p3_1706701674_wGkUSFcldcHG1x8B"
          ),
        text: "Learn More",
      },
    },
    {
      id: "yurt",
      title: "Forest Yurt",
      price: "Pay-What-Feels-Right",
      description:
        "Nestled in the trees on a large deck with the sounds of birds and squirrels all around, this unique structure spans 15 ft across with 14 triangular sides. It holds a double bed, dining table, rocking chair, 3 burner stove, sink with water, full kitchenette and all the cooking utensils you need. A wood stove radiates heat throughout the space, creating a snug and inviting atmosphere.",
      images: yurtImages,
      hasCalendar: true,
      calendarProps: {
        propertyType: "Yurt",
        calendarId: process.env.REACT_APP_YURT_CALENDAR_ID,
      },
      buttonProps: {
        onClick: () =>
          handleLinkClick(
            "https://glampinghub.com/canada/novascotia/hantscounty/yurt-rental-weekend-getaway-in-nova-scotia-canada/"
          ),
        text: "Learn More",
      },
    },
    {
      id: "bus",
      title: "Rennovated School Bus",
      description:
        "The nostalgia of a school bus meets modern comfort and style. We've transformed a classic school bus into a cozy retreat space. With high-speed onboard wifi, a propane stove, and a woodstove for when the evening chill sets in.",
      images: busImages,
      hasCalendar: false,
    },
    {
      id: "cabin",
      title: "Rustic Cabin",
      description:
        "This spacious two-story cabin, larger than our other rentals, offers a cozy wood stove, a simple kitchen, and a living area on the main floor, complemented by a loft bedroom upstairs where you can wake up to views of the treetops. Although charming, the cabin has a rustic charm with visible studs and windows lacking trim, giving it an unfinished feel. Despite this, guests consistently describe it as a peaceful and cozy retreat!",
      images: cabinImages,
      hasCalendar: false,
    },
  ];

  return (
    <div className="content-container">
      <div className="services-hero">
        {!isMobile && (
          <div className="services-hero-left">
            <img alt="dome hero" src={servicesHero} />
          </div>
        )}
        <div className="services-hero-right">
          <h1 className="display-font">Come Stay With Us!</h1>
          {isMobile && <img alt="dome hero" src={servicesHero} />}
          <p>
            Located just an hour from Halifax and a stone's throw away from the
            epic Shubenacadie River and the Bay of Fundy, our property is an
            ideal starting point for endless exploration. Whether you fancy a
            leisurely walk, a ski trip, or a scenic bike ride, the sprawling
            5-mile river trail offers a bounty of natural beauty.
          </p>
          <p className="bold">
            On-site professional massage and reiki services available with any
            rental
          </p>
          <p>
            Discover a unique getaway experience with our cozy accomodations
            nestled in nature.{" "}
          </p>
        </div>
      </div>
      <div className="possible-rentals">
        <div>
          <h2 className="display-font">Short Term Rentals</h2>
          <p>Available on a night by night basis</p>
          <ul>
            <Link
              to="dome"
              spy={true}
              smooth={true}
              offset={-80}
              duration={500}
            >
              <li>Earth and Aircrete Dome Home</li>
            </Link>
            <Link
              to="yurt"
              spy={true}
              smooth={true}
              offset={-80}
              duration={500}
            >
              <li>Forest Yurt</li>
            </Link>
          </ul>
        </div>
        <div>
          <h2 className="display-font">Longer Stays</h2>
          <p>Available for extended retreats or work-exchange opportunities</p>
          <ul>
            <Link to="bus" spy={true} smooth={true} offset={-80} duration={500}>
              <li>Rennovated School Bus</li>
            </Link>
            <Link
              to="cabin"
              spy={true}
              smooth={true}
              offset={-80}
              duration={500}
            >
              <li>Rustic Cabin</li>
            </Link>
          </ul>
        </div>
      </div>

      {rentals.map((rental) => (
        <RentalContainer
          key={rental.id}
          rental={rental}
          isMobile={isMobile}
          bookingBounds={bookingBounds}
        />
      ))}
    </div>
  );
}

export default Services;
