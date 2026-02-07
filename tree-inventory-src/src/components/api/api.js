import emailjs from "emailjs-com";
import { getConfirmationMessage } from "./getConfirmationMessage";

const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(value);
};


export const postFormData = async (formData) => {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/add-report`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      },
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();

    return data;
  } catch (error) {
    console.error("api.js: Error submitting report:", error);
  }
};

export const postPendingEtransfer = async (formData) => {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/add-pending-etransfer`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      },
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("api.js: Error posting etransfer:", error);
  }
};

export const updateInventory = async (itemsPurchased, reduceInventory) => {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/update-inventory`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          itemsPurchased: itemsPurchased,
          reduceInventory: reduceInventory,
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
  } catch (error) {
    console.error("api.js: Error updating inventory:", error);
  }
};

export const getAdminSettings = async () => {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/admin-booking-bounds`,
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("api.js: Error retrieving admin settings:", error);
    return null;
  }
};

export const getOrderDetails = async (orderId) => {
  try {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/get-order-details`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: orderId,
        }),
      },
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("api.js: Error retrieving order details:", error);
  }
};

export const createPaymentIntent = async (totalInCents) => {
  const response = await fetch(
    `${process.env.REACT_APP_BACKEND_URL}/stripe/create-payment-intent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: totalInCents }),
    },
  );
  if (!response.ok) {
    console.error("HTTP Error:", response.statusText);
    return null;
  }

  const paymentIntentData = await response.json();
  if (!paymentIntentData) {
    return null;
  }
  return paymentIntentData.clientSecret;
};
export const sendOrderConfirmationEmail = async (
  { name,
    emailAddress,
    costs,
    itemsPurchased,
    pickupLocation,
    orderId
  }
) => {
  const emailParams = {
    to_name: name,
    to_email: emailAddress,
    order_subtotal: costs.subtotal,
    order_tax: costs.tax,
    order_credit_card_fee: costs.credit || "0",
    order_total: costs.total,
    order_coupon_savings: costs.couponSavings || "0",
    items_purchased: itemsPurchased,
    pickup_location: pickupLocation,
    order_id: orderId,
  };
  try {
    const emailResponse = await emailjs.send(
      process.env.REACT_APP_EMAILJS_SERVICE_ID,
      process.env.REACT_APP_EMAILJS_TEMPLATE_ID,
      emailParams,
      process.env.REACT_APP_EMAILJS_PUBLIC_KEY,
    );
    return true;
  } catch (error) {
    console.error("api.js: Failed to send email:", error);
    return false;
  }
};

export const sendBookingConfirmationEmail = async (
  rentalName,
  name,
  bookingTime,
  emailAddress,
  rentalStart,
  rentalEnd,
) => {
  const options = {
    year: "numeric",
    month: "long",
    day: "numeric",
  };

  const formatter = new Intl.DateTimeFormat("en-US", options);
  const formattedDate = formatter.format(bookingTime);

  // Format rental dates if they're Date objects or date strings
  const formatRentalDate = (dateInput) => {
    if (dateInput instanceof Date) {
      return formatter.format(dateInput);
    } else if (typeof dateInput === "string") {
      // If it's already a formatted string, return as is
      return dateInput;
    }
    return dateInput; // Return as is if it's something else
  };

  const emailParams = {
    name: name.split(" ")[0],
    to_email: emailAddress,
    time: formattedDate,
    rental_start: formatRentalDate(rentalStart),
    rental_end: formatRentalDate(rentalEnd),
    message: getConfirmationMessage(rentalName),
  };

  try {
    const emailResponse = await emailjs.send(
      process.env.REACT_APP_EMAILJS_SERVICE_ID,
      process.env.REACT_APP_EMAILJS_BOOKING_TEMPLATE_ID,
      emailParams,
      process.env.REACT_APP_EMAILJS_PUBLIC_KEY,
    );
    return true;
  } catch (error) {
    console.error("api.js: Failed to send booking confirmation email:", error);
    console.error("Error details:", error.text || error.message || error);
    return false;
  }
};
