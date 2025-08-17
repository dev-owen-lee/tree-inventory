import React, { useState, useEffect, useRef, memo } from "react";
import "./storecard.scss";
import random from "random";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../__redux/slices/StoreSlice";
import Button from "./Button/Button";

const StoreCard = memo(({ index, productInfo, onCardClick }) => {
  const [rotation, setRotation] = React.useState(0);
  const [scale, setScale] = React.useState(1);
  const [bottomPadding, setBottomPadding] = useState("15px");
  const [showOverlay, setShowOverlay] = useState(false);
  const [buttonScale, setButtonScale] = useState(1);
  const isMobile = useSelector((state) => state.appSlice.isMobile);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imageRef = useRef(null);

  const titleRef = useRef(null);
  const dispatch = useDispatch();
  useEffect(() => {
    if (titleRef.current) {
      const height = titleRef.current.clientHeight;
      // Assuming that one line height is 24px, for example
      if (height > 24) {
        // If the height is more than 24px, then it's likely two lines
        setBottomPadding("2px"); // Adjust this value as needed
      }
    }
  }, [productInfo.title]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && imageRef.current) {
            // Load the actual image
            imageRef.current.src = productInfo.imagePath;
          }
        });
      },
      { rootMargin: "50px" }
    );

    if (imageRef.current) {
      observer.observe(imageRef.current);
    }

    return () => observer.disconnect();
  }, [productInfo.imagePath]);

  const handleMouseEnter = () => {
    // Generate a random degree between -20 and 20
    const randomDegree = random.boolean()
      ? random.int(5, 10)
      : random.int(-5, -10);
    setRotation(randomDegree);
    setScale(1.1);
  };
  //rotate the image that amount of degrees when mousing over
  const imageStyle = {
    transition: "transform 0.3s ease-in-out",
    transform: `scale(${scale}) rotate(${rotation}deg)`,
  };
  const handleMouseLeave = () => {
    setScale(1.0);
    setRotation(0);
  };

  const handleAddToCart = (event) => {
    event.stopPropagation();

    setButtonScale(0.95);
    setTimeout(() => setButtonScale(1), 150);

    const productDataForCart = {
      title: productInfo.title,
      price: productInfo.price,
      imagePath: productInfo.imagePath,
      numInCart: 1,
      size: productInfo.size,
      form: productInfo.form,
      key: Math.random() * 11,
    };
    dispatch(addToCart(productDataForCart));

    setShowOverlay(true);
    setTimeout(() => setShowOverlay(false), 2500);
  };

  const handleImageError = (e) => {
    e.target.src = "./store-images/rootstock.png";
  };

  return (
    <div
      key={index}
      className="product-card"
      onClick={() => onCardClick(productInfo)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {showOverlay && (
        <div className="overlay">
          <span className="overlay-text">Added to Cart!</span>
        </div>
      )}
      <div className="img-container">
        {!isMobile && (
          <>
            {!imageLoaded && (
              <img src="./store-images/rootstock.png" alt="Loading" />
            )}
            <img
              ref={imageRef}
              style={{
                ...imageStyle,
                display: imageLoaded ? "block" : "none",
              }}
              src="./store-images/rootstock.png" // Initial placeholder
              onLoad={() => setImageLoaded(true)}
              onError={handleImageError}
              alt={productInfo.title}
            />
          </>
        )}
        {isMobile && (
          <img
            loading="lazy"
            src={productInfo.imagePath}
            onError={handleImageError}
            alt="Product"
          />
        )}
      </div>
      <h3 ref={titleRef}>{productInfo.title}</h3>
      <p className={productInfo.inStock ? "available" : "unavailable"}>
        {productInfo.inStock ? "In Stock" : "Unavailable"}
      </p>
      <div className="card-bot" style={{ marginTop: bottomPadding }}>
        <p className="price">{productInfo.price}$</p>
        <Button onClick={handleAddToCart} disabled={!productInfo.inStock}>
          Add to Cart
        </Button>
      </div>
    </div>
  );
});
export default StoreCard;
