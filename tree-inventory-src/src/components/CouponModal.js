import { useEffect } from "react";
import { createPortal } from "react-dom";
import Button from "./Button/Button";
import "./couponModal.scss";

const CouponModal = ({ storeData, formData, setFormData, show, onClose }) => {
  useEffect(() => {
    if (!show) {
      return undefined;
    }
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [show]);

  if (!show) {
    return null;
  }

  const createCoupon = async () => {
    const stringifiedFormData = {
      ...formData,
      whenBuying: formData.whenBuying
        .filter((innerArray) => innerArray.length > 0)
        .map((innerArray) => innerArray.join(", "))
        .join("\nAND \n"),
    };
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/google-sheets/add-coupon`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(stringifiedFormData),
        },
      );
      if (response.ok) {
        onClose();
      }
    } catch (error) {
      console.error("Error creating coupon:", error);
    }
  };

  const handleFormChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRemoveCondition = (groupIndex) => {
    const updatedWhenBuying = formData.whenBuying.filter(
      (_, index) => index !== groupIndex,
    );
    setFormData({ ...formData, whenBuying: updatedWhenBuying });
  };

  const handleItemSelection = (groupIndex, itemName) => {
    const updatedGroup = [...formData.whenBuying[groupIndex]];
    const itemIndex = updatedGroup.indexOf(itemName);

    if (itemIndex > -1) {
      updatedGroup.splice(itemIndex, 1);
    } else {
      updatedGroup.push(itemName);
    }

    const updatedWhenBuying = [...formData.whenBuying];
    updatedWhenBuying[groupIndex] = updatedGroup;
    setFormData({ ...formData, whenBuying: updatedWhenBuying });
  };

  const getAllTrees = (storeData) => {
    const allTrees = [];

    for (const category in storeData) {
      if (storeData.hasOwnProperty(category)) {
        const categoryData = storeData[category];

        if (typeof categoryData === "object" && !Array.isArray(categoryData)) {
          for (const subCategory in categoryData) {
            if (categoryData.hasOwnProperty(subCategory)) {
              allTrees.push(
                ...categoryData[subCategory].flatMap((item) => item),
              );
            }
          }
        } else {
          allTrees.push(...categoryData.flatMap((item) => item));
        }
      }
    }
    return allTrees;
  };

  const handleAddCondition = () => {
    if (formData.whenBuying.length < 6) {
      const updatedWhenBuying = [...formData.whenBuying, []];
      setFormData({ ...formData, whenBuying: updatedWhenBuying });
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    createCoupon();
  };

  const allItems = getAllTrees(storeData);

  const modal = (
    <div
      className="coupon-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coupon-modal-title"
      onClick={onClose}
    >
      <div
        className="coupon-modal-content"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="coupon-modal-header">
          <h2 id="coupon-modal-title" className="coupon-modal-title">
            Create a store coupon
          </h2>
        </div>

        <form className="coupon-modal-form" onSubmit={handleSubmit}>
          <div className="coupon-modal-body">
            <ol className="coupon-instructions">
              <li><strong>01.</strong> Pick a coupon code customers will type at checkout.</li>
              <li><strong>02.</strong> Enter how many dollars the coupon takes off .</li>
              <li><strong>03.</strong> Choose what must be in the cart.</li>
            </ol>

            <div className="coupon-example">
              <p className="coupon-example-label">Example</p>
              <p>
                Code SAVE10 is $10 off when you buy two apple trees.
                <br />
                <br /> Add 2 required items, and select all apple trees in both
                boxes. This tells the system: "the user must have one item from
                each of these lists of required items for the discount to
                apply."
              </p>
            </div>

            <div className="coupon-form-container">
              <section className="coupon-step-block">
                <h3 className="coupon-step-title">
                  <span className="coupon-step-num">1</span>
                  Coupon code
                </h3>
                <div className="coupon-field">
                  <label className="visually-hidden" htmlFor="coupon-code">
                    Coupon code
                  </label>
                  <input
                    type="text"
                    id="coupon-code"
                    name="couponCode"
                    placeholder="SAVE10"
                    value={formData.couponCode}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </section>

              <section className="coupon-step-block">
                <h3 className="coupon-step-title">
                  <span className="coupon-step-num">2</span>
                  Dollar savings
                </h3>
                <div className="coupon-field coupon-field--savings">
                  <label className="visually-hidden" htmlFor="coupon-savings">
                    Savings in dollars
                  </label>
                  <div className="savings-input-row">
                    <input
                      type="text"
                      id="coupon-savings"
                      name="dollarsSaved"
                      inputMode="decimal"
                      placeholder="10"
                      value={formData.dollarsSaved}
                      onChange={handleFormChange}
                      required
                    />
                    <span className="savings-suffix" aria-hidden="true">
                      $
                    </span>
                  </div>
                </div>
              </section>

              <section className="coupon-step-block">
                <h3 className="coupon-step-title">
                  <span className="coupon-step-num">3</span>
                  Required items in the cart
                </h3>
                <p className="coupon-step-hint">
                  {formData.whenBuying.length === 0
                    ? "Optional. Skip this step if the coupon should work on any order. Otherwise add a box for each item the customer must buy."
                    : "In each box, check every variety that counts for that slot. The customer only needs one of the checked varieties in that box."}
                </p>
                <div className="conditions-container">
                  {formData.whenBuying.map((group, groupIndex) => (
                    <div className="condition-slot-wrapper" key={groupIndex}>
                      {groupIndex > 0 && (
                        <p className="condition-and" aria-hidden="true">
                          and
                        </p>
                      )}
                      <div className="when-buying-container">
                        <div className="when-buying-header">
                          <p>Box {groupIndex + 1}</p>
                          <button
                            type="button"
                            className="remove-condition-button"
                            aria-label={`Remove box ${groupIndex + 1}`}
                            onClick={() => handleRemoveCondition(groupIndex)}
                          >
                            Remove
                          </button>
                        </div>
                        {allItems.map((item) => {
                          const inputId = `${groupIndex}-${item.Variety}`;
                          return (
                            <label
                              className="condition-item"
                              key={inputId}
                              htmlFor={inputId}
                            >
                              <input
                                type="checkbox"
                                id={inputId}
                                name={item.Variety}
                                value={item.Variety}
                                checked={group.includes(item.Variety)}
                                onChange={() =>
                                  handleItemSelection(groupIndex, item.Variety)
                                }
                              />
                              <span>{item.Variety}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {formData.whenBuying.length < 6 && (
                  <Button
                    type="button"
                    className="add-condition-btn"
                    onClick={handleAddCondition}
                  >
                    {formData.whenBuying.length === 0
                      ? "Add required item"
                      : "Add another required item"}
                  </Button>
                )}
              </section>
            </div>
          </div>

          <div className="coupon-modal-footer">
            <Button type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Create coupon</Button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default CouponModal;
