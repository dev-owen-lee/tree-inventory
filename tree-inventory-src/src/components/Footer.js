import React from "react";
import "./footer.scss"; // Path to your Footer.scss file
import { Link } from "react-router-dom";
import phoneIcon from "../assets/icons/phone.png";
import emailIcon from "../assets/icons/email.png";
import FBIcon from "../assets/icons/facebook.svg";
import adminIcon from "../assets/icons/admin-icon.png";

const Footer = () => {
  return (
    <footer id="footer" className="footer">
      <div className="left">
        <div className="contact-pair">
          <img src={phoneIcon} alt="Phone" className="phone-icon" />
          <span className="phone-number">(902) 237-9291</span>
        </div>
        <div className="contact-pair">
          <img src={emailIcon} alt="Email" className="email-icon" />
          <span className="phone-number">maplegrovepermaculture@gmail.com</span>
        </div>
      </div>
      <div className="right">
        <a
          className="contact-pair link"
          href="https://www.facebook.com/people/Maple-Grove-Permaculture/100037322333641/"
        >
          <img src={FBIcon} alt="Facebook" className="fb-icon" />
          <span>Maple Grove Permaculture</span>
        </a>
        <Link className="contact-pair link" to="/donate">
          $<p>Donate</p>
        </Link>
        <Link className="contact-pair link" to="/admin">
          <img src={adminIcon} alt="Admin" className="admin-icon" />
          <p>Admin</p>
        </Link>
      </div>
    </footer>
  );
};

export default Footer;
