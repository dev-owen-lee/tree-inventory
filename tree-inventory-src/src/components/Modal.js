import React, { useState, useEffect, useRef } from "react";
import "./modal.scss";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../__redux/slices/StoreSlice";
import Tooltip from "./Tooltip";
import tooltipIcon from "../assets/icons/tooltip.png";
import Button from "./Button/Button";

const Modal = ({ product, onClose }) => {
  const [quantity, setQuantity] = useState(1);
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

  const handleAddToCart = (event) => {
    event.stopPropagation();
    const productDataForCart = {
      title: product.title,
      price: product.price,
      imagePath: product.imagePath,
      numInCart: quantity,
      size: product.size,
      form: product.form,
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
          <p>x</p>
        </button>
        <div className="modal-left">
          <h2>{product.title}</h2>
          <p className="price">{product.price}$</p>
          <p className={product.inStock ? "available" : "unavailable"}>
            {product.inStock ? "In Stock" : "Currently Unavailable"}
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
                disabled={!product.inStock}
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
            {product.size && (
              <Tooltip text="The sizes listed in cm are heights. Those in mm are the width of the trunk.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Size: </span>
                  <span>{product.size}</span>
                </div>
              </Tooltip>
            )}

            {product.form && (
              <Tooltip text="Many of the items are being sold bare root. meaning that there is no soil or pot with the plant and that it must be planted immediately or stored appropriately.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Form: </span>
                  <span>{product.form}</span>
                </div>
              </Tooltip>
            )}
            {product.rootstock && (
              <Tooltip text="Rootstock refers to the lower part of a grafted plant, determining the tree's growth rate, size, and resilience. It affects the fruit yield, disease resistance, and adaptability to soil and climate conditions.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Rootstock: </span>
                  <span>{product.rootstock}</span>
                </div>
              </Tooltip>
            )}
            {product.pollination && (
              <Tooltip text="Proper pollination is essential for some plants to produce fruit. Make sure you understand the pollination requirements of your purchase.">
                <div className="product-detail">
                  <img
                    className="__tooltip"
                    alt="tooltip icon"
                    src={tooltipIcon}
                  />
                  <span className="bold">Pollination: </span>
                  <span>{product.pollination}</span>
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
