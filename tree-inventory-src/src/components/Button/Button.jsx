import React from "react";
import "./button.scss";
const Button = ({ children, onClick, variant, className, disabled }) => {
  console.log(children);
  return (
    <button
      className={`Button ${variant} ${className} ${disabled ? "disabled" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
};

export default Button;
