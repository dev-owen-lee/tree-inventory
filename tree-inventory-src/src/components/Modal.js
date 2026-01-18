import React, { useState, useEffect, useRef } from "react";
import "./modal.scss";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../__redux/slices/StoreSlice";
import Tooltip from "./Tooltip";
import tooltipIcon from "../assets/icons/tooltip.png";
import Button from "./Button/Button";

const Modal = ({ product, onClose }) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState(0); // Index of selected size
  const modalRef = useRef(null);
  const [showOverlay, setShowOverlay] = useState(false);
  const dispatch = useDispatch();

  const descriptionRef = useRef(null);
  const [showScrollbar, setShowScrollbar] = useState(false);
  const isMobile = useSelector((state) => state.appSlice.isMobile);

  useEffect(() => {
    const descriptionContainer = descriptionRef.current;
    if (descriptionContainer) {
      const isOverflowing =
        descriptionContainer.scrollHeight >
        parseFloat(getComputedStyle(descriptionContainer).fontSize) * 15;
      setShowScrollbar(isOverflowing);
    }
  }, [product.description]);

  // Get current size details
  const currentSize = product.availableSizes
    ? product.availableSizes[selectedSize]
    : null;
  const isCurrentSizeInStock = currentSize
    ? currentSize.inStock
    : product.inStock;
  const currentPrice = currentSize ? currentSize.price : product.price;
  const currentSizeValue = currentSize ? currentSize.size : product.size;
  const currentForm = currentSize ? currentSize.form : product.form;
  const currentRootstock = currentSize
    ? currentSize.rootstock
    : product.rootstock;
  const currentPollination = currentSize
    ? currentSize.pollination
    : product.pollination;

  const handleSizeChange = (event) => {
    setSelectedSize(parseInt(event.target.value));
  };

  const handleAddToCart = (event) => {
    event.stopPropagation();
    const productDataForCart = {
      title: product.title,
      price: currentPrice,
      imagePath: product.imagePath,
      numInCart: quantity,
      size: currentSizeValue,
      form: currentForm,
      key: Math.random() * 11,
    };

    dispatch(addToCart(productDataForCart));
    setShowOverlay(true);
    setTimeout(() => setShowOverlay(false), 2500);
  };

  useEffect(() => {
    const handleContainerClick = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };

    const handleEscapeKey = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const container = document.querySelector(".store-content");
    if (container) {
      container.addEventListener("click", handleContainerClick);
    }

    document.addEventListener("keydown", handleEscapeKey);

    return () => {
      if (container) {
        container.removeEventListener("click", handleContainerClick);
      }
      document.removeEventListener("keydown", handleEscapeKey);
    };
  }, [onClose]);

  const handleImageError = (e) => {
    e.target.src = "./store-images/rootstock.png";
  };

  const handleQuantityChange = (e) => {
    const newQuantity = e.target.value;
    setQuantity(newQuantity ? parseInt(newQuantity, 10) : "");
  };

  const handleQuantityBlur = () => {
    if (!quantity || quantity < 1) {
      setQuantity(1);
    }
  };

  const incrementQuantity = () => {
    setQuantity((prev) => prev + 1);
  };

  const decrementQuantity = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal" ref={modalRef}>
        {showOverlay && (
          <div className="overlay">
            Added {quantity} {quantity === 1 ? "item" : "items"} to Cart!
          </div>
        )}
        <button
          className="close-button"
          onClick={onClose}
          aria-label="Close modal"
        >
          <CloseButton size={24} />
        </button>
        <div className="modal-left">
          <h2>{product.title}</h2>

          {/* Size selector - only show if multiple sizes available */}
          {product.availableSizes && product.availableSizes.length > 1 && (
            <div className="modal-size-selector">
              <label htmlFor="size-select">Size:</label>
              <select
                id="size-select"
                value={selectedSize}
                onChange={handleSizeChange}
                className="size-dropdown"
              >
                {product.availableSizes.map((size, index) => (
                  <option key={index} value={index}>
                    {size.size} - ${size.price}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="price">${currentPrice}</p>
          <p className={isCurrentSizeInStock ? "available" : "unavailable"}>
            {isCurrentSizeInStock ? "In Stock" : "Currently Unavailable"}
          </p>
          <div className="mobile-product-img">
            {isMobile && (
              <img
                src={product.imagePath}
                onError={handleImageError}
                alt={product.title}
              />
            )}
          </div>
          <div
            className={`product-description-container ${
              showScrollbar ? "scrollable" : ""
            }`}
            ref={descriptionRef}
          >
            <p>{product.description}</p>
          </div>
          <div>
            <div className="quantity-input-container">
              <div className="quantity-controls">
                <button
                  type="button"
                  onClick={decrementQuantity}
                  disabled={quantity <= 1}
                  className="quantity-btn"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <input
                  type="number"
                  value={quantity}
                  onChange={handleQuantityChange}
                  onBlur={handleQuantityBlur}
                  min="1"
                  aria-label="Product quantity"
                />
                <button
                  type="button"
                  onClick={incrementQuantity}
                  className="quantity-btn"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <Button
                disabled={!isCurrentSizeInStock}
                onClick={handleAddToCart}
                className="add-to-cart-btn"
                variant="secondary"
              >
                Add to Cart
              </Button>
            </div>
          </div>
        </div>
        <div className="modal-right">
          {!isMobile && (
            <img
              src={product.imagePath}
              onError={handleImageError}
              alt={product.title}
              loading="lazy"
            />
          )}
          <div className="product-detail-container">
            {currentSizeValue && (
              <Tooltip text="The sizes listed in cm are heights. Those in mm are the width of the trunk.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Size: </span>
                  <span>{currentSizeValue}</span>
                </div>
              </Tooltip>
            )}

            {currentForm && (
              <Tooltip text="Many of the items are being sold bare root. meaning that there is no soil or pot with the plant and that it must be planted immediately or stored appropriately.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Form: </span>
                  <span>{currentForm}</span>
                </div>
              </Tooltip>
            )}
            {currentRootstock && (
              <Tooltip text="Rootstock refers to the lower part of a grafted plant, determining the tree's growth rate, size, and resilience. It affects the fruit yield, disease resistance, and adaptability to soil and climate conditions.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Rootstock: </span>
                  <span>{currentRootstock}</span>
                </div>
              </Tooltip>
            )}
            {currentPollination && (
              <Tooltip text="Proper pollination is essential for some plants to produce fruit. Make sure you understand the pollination requirements of your purchase.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Pollination: </span>
                  <span>{currentPollination}</span>
                </div>
              </Tooltip>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Modal;
// A reusable SVG close (X) button for modals
const CloseButton = ({ size = 24 }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.29289 5.29289C5.68342 4.90237 6.31658 4.90237 6.70711 5.29289L12 10.5858L17.2929 5.29289C17.6834 4.90237 18.3166 4.90237 18.7071 5.29289C19.0976 5.68342 19.0976 6.31658 18.7071 6.70711L13.4142 12L18.7071 17.2929C19.0976 17.6834 19.0976 18.3166 18.7071 18.7071C18.3166 19.0976 17.6834 19.0976 17.2929 18.7071L12 13.4142L6.70711 18.7071C6.31658 19.0976 5.68342 19.0976 5.29289 18.7071C4.90237 18.3166 4.90237 17.6834 5.29289 17.2929L10.5858 12L5.29289 6.70711C4.90237 6.31658 4.90237 5.68342 5.29289 5.29289Z"
      fill="#0F1729"
    />
  </svg>
);
