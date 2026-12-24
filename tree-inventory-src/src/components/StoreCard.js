import React, { memo, useState } from "react";
import "./storecard.scss";
import { useDispatch } from "react-redux";
import { addToCart } from "../__redux/slices/StoreSlice";
import { storeImageFallback, storeImageSrc } from "../utility/storeImage";
import { formatCurrency } from "../utility/UtilityFuncs";
import Button from "./Button/Button";

const StoreCard = memo(({ productInfo, onCardClick }) => {
  const [showOverlay, setShowOverlay] = useState(false);
  const [selectedSize, setSelectedSize] = useState(0);
  const dispatch = useDispatch();

  const currentSize = productInfo.availableSizes
    ? productInfo.availableSizes[selectedSize]
    : null;
  const isCurrentSizeInStock = currentSize
    ? currentSize.inStock
    : productInfo.inStock;

  const handleSizeChange = (event) => {
    event.stopPropagation();
    setSelectedSize(parseInt(event.target.value, 10));
  };

  const handleAddToCart = (event) => {
    event.stopPropagation();

    const selectedSizeData = productInfo.availableSizes
      ? productInfo.availableSizes[selectedSize]
      : null;

    dispatch(
      addToCart({
        title: productInfo.title,
        price: selectedSizeData ? selectedSizeData.price : productInfo.price,
        imagePath: storeImageSrc(productInfo.imagePath),
        numInCart: 1,
        size: selectedSizeData ? selectedSizeData.size : productInfo.size,
        form: selectedSizeData ? selectedSizeData.form : productInfo.form,
        key: Math.random() * 11,
      }),
    );

    setShowOverlay(true);
    setTimeout(() => setShowOverlay(false), 2500);
  };

  const handleImageError = (event) => {
    event.target.src = storeImageFallback();
  };

  const openDetails = () => {
    onCardClick(productInfo);
  };

  return (
    <article className="product-card" onClick={openDetails}>
      {showOverlay && (
        <div className="overlay">
          <span className="overlay-text">Added to Cart!</span>
        </div>
      )}
      <button
        type="button"
        className="product-card-details"
        onClick={openDetails}
      >
        <div className="img-container">
          <img
            src={storeImageSrc(productInfo.imagePath)}
            onError={handleImageError}
            alt=""
            loading="lazy"
          />
        </div>
        <h3>{productInfo.title}</h3>
      </button>

      {productInfo.availableSizes && productInfo.availableSizes.length > 1 && (
        <div
          className="size-selector"
          onClick={(event) => event.stopPropagation()}
        >
          <label
            className="visually-hidden"
            htmlFor={`size-${productInfo.title.replace(/\s+/g, "-")}`}
          >
            Size for {productInfo.title}
          </label>
          <select
            id={`size-${productInfo.title.replace(/\s+/g, "-")}`}
            value={selectedSize}
            onChange={handleSizeChange}
            className="size-dropdown"
          >
            {productInfo.availableSizes.map((size, index) => (
              <option key={index} value={index}>
                {size.size} - {formatCurrency(size.price)}
              </option>
            ))}
          </select>
        </div>
      )}

      {!isCurrentSizeInStock && <p className="unavailable">Unavailable</p>}
      <div className="card-bot">
        <p className="price">
          {formatCurrency(currentSize ? currentSize.price : productInfo.price)}
        </p>
        <Button
          variant="primary"
          className="add-to-cart-button"
          onClick={handleAddToCart}
          disabled={!isCurrentSizeInStock}
        >
          Add to Cart
        </Button>
      </div>
    </article>
  );
});

export default StoreCard;
