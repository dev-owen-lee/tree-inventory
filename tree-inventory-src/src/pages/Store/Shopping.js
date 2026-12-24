import { memo, useCallback, useMemo, useState } from "react";
import magnifyingGlass from "../../assets/icons/search.png";
import Button from "../../components/Button/Button";
import Modal from "../../components/Modal";
import StoreCard from "../../components/StoreCard";
import { storeImageSrc } from "../../utility/storeImage";
import "./shopping.scss";
import {
  faCheck,
  faSquare,
  faSquareCheck,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const CATEGORIES = [
  "Everything",
  "Fruit Trees",
  "Nut and Other Tree Seedlings",
  "Perennials, Berries and Bushes",
  "Rootstock",
  "Supplies",
];

function matchesSearch(item, searchTerm) {
  if (!searchTerm) return true;
  const needle = searchTerm.toLowerCase();
  return (
    item.Variety.toLowerCase().includes(needle) ||
    (item.Description && item.Description.toLowerCase().includes(needle)) ||
    (item.description && item.description.toLowerCase().includes(needle))
  );
}

const Shopping = ({ storeData }) => {
  const [storeTab, setStoreTab] = useState("Everything");
  const [activeProduct, setActiveProduct] = useState(null);
  const [sortType, setSortType] = useState("alphabetical");
  const [showOnlyAvailable, setShowOnlyAvailable] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const fruitTrees = useMemo(
    () => ({
      "Apple Trees": storeData["fruit trees"]["apple"].flatMap((item) => item),
      "Pear Trees": storeData["fruit trees"]["pear"].flatMap((item) => item),
      "Peach and Nectarine Trees": storeData["fruit trees"]["peach"].flatMap(
        (item) => item,
      ),
      "Sour Cherry Trees": storeData["fruit trees"]["sour cherry"].flatMap(
        (item) => item,
      ),
      "Sweet Cherry Trees": storeData["fruit trees"]["sweet cherry"].flatMap(
        (item) => item,
      ),
      "Apricot Trees": storeData["fruit trees"]["apricot"].flatMap(
        (item) => item,
      ),
      "Plum Trees": storeData["fruit trees"]["plum"].flatMap((item) => item),
    }),
    [storeData],
  );
  const nutOthers = storeData["nut & other trees"].flatMap((item) => item);
  const perennialBerryBushes = storeData["perennials berries & bushes"].flatMap(
    (item) => item,
  );
  const rootstock = storeData["rootstock"].flatMap((item) => item);
  const supplies = storeData["supplies"].flatMap((item) => item);
  const allTrees = [
    ...Object.values(fruitTrees),
    ...nutOthers,
    ...perennialBerryBushes,
    ...rootstock,
    ...supplies,
  ].flatMap((item) => item);

  function sortProducts(products, nextSortType) {
    return products.sort((a, b) => {
      if (a.inStock && !b.inStock) return -1;
      if (!a.inStock && b.inStock) return 1;

      if (nextSortType === "alphabetical") {
        return a.title.localeCompare(b.title);
      } else if (nextSortType === "priceLowHigh") {
        return a.price - b.price;
      }

      return 0;
    });
  }

  const groupItemsByVariety = useCallback((items) => {
    const grouped = {};

    items.forEach((item) => {
      const variety = item.Variety;
      if (!grouped[variety]) {
        grouped[variety] = [];
      }
      grouped[variety].push(item);
    });

    return grouped;
  }, []);

  const createProductObject = useCallback((variety, items) => {
    const sanitizedVariety = variety
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");

    let imagePath = `${process.env.PUBLIC_URL}/store-images/${sanitizedVariety}.png`;

    if (variety.toLowerCase().includes("haskap")) {
      imagePath = `./store-images/haskap.png`;
    }

    if (
      variety.toLowerCase().includes("wild") &&
      variety.toLowerCase().includes("buckthorn")
    ) {
      imagePath = `./store-images/lord-sea-buckthorn.png`;
    }
    if (
      variety.toLowerCase().includes("english") &&
      variety.toLowerCase().includes("walnut")
    ) {
      imagePath = `./store-images/english-walnut.png`;
    }

    const sortedItems = [...items].sort(
      (a, b) => parseFloat(a.Price) - parseFloat(b.Price),
    );

    return new Product(variety, sortedItems, storeImageSrc(imagePath));
  }, []);

  const filteredAndSortedProducts = useMemo(() => {
    let productList =
      storeTab === "Everything"
        ? allTrees
        : storeTab === "Nut and Other Tree Seedlings"
          ? nutOthers
          : storeTab === "Perennials, Berries and Bushes"
            ? perennialBerryBushes
            : storeTab === "Supplies"
              ? supplies
              : storeTab === "Rootstock"
                ? rootstock
                : allTrees;

    if (searchTerm) {
      productList = productList.filter((item) =>
        matchesSearch(item, searchTerm),
      );
    }

    if (showOnlyAvailable) {
      productList = productList.filter((item) => item.Inventory > 0);
    }

    const groupedItems = groupItemsByVariety(productList);
    const products = Object.entries(groupedItems).map(([variety, items]) => {
      return createProductObject(variety, items);
    });

    return sortProducts(products, sortType);
  }, [
    storeTab,
    searchTerm,
    showOnlyAvailable,
    sortType,
    allTrees,
    nutOthers,
    perennialBerryBushes,
    supplies,
    rootstock,
    createProductObject,
    groupItemsByVariety,
  ]);

  const fruitBaskets = useMemo(() => {
    return Object.entries(fruitTrees)
      .map(([key, value]) => {
        if (!value || !value.length) return null;

        const filteredValue = value.filter((item) => {
          if (showOnlyAvailable && item.Inventory <= 0) return false;
          return matchesSearch(item, searchTerm);
        });

        if (!filteredValue.length) return null;

        const groupedItems = groupItemsByVariety(filteredValue);
        const products = Object.entries(groupedItems).map(
          ([variety, items]) => {
            return createProductObject(variety, items);
          },
        );

        return { key, products: sortProducts([...products], sortType) };
      })
      .filter(Boolean);
  }, [
    fruitTrees,
    showOnlyAvailable,
    searchTerm,
    sortType,
    groupItemsByVariety,
    createProductObject,
  ]);

  const handleCardClick = useCallback((productInfo) => {
    setActiveProduct(productInfo);
  }, []);

  const handleSortChange = useCallback((event) => {
    setSortType(event.target.value);
  }, []);

  const handleAvailableChange = () => {
    setShowOnlyAvailable(!showOnlyAvailable);
  };

  const handleCloseModal = () => {
    setActiveProduct(null);
  };

  const handleSearchTermChange = (event) => {
    setSearchTerm(event.target.value);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStoreTab("Everything");
    setShowOnlyAvailable(true);
  };

  const hasMatches =
    storeTab === "Fruit Trees"
      ? fruitBaskets.length > 0
      : filteredAndSortedProducts.length > 0;

  return (
    <div className="shopping-container">
      <div className="store-toolbar">
        <div className="store-toolbar-primary">
          <div className="search-container">
            <label className="visually-hidden" htmlFor="store-search">
              Search plants
            </label>
            <input
              id="store-search"
              type="search"
              className="search-input"
              placeholder="Search plants"
              value={searchTerm}
              onChange={handleSearchTermChange}
            />
            <span className="search-icon" aria-hidden="true">
              <img className="__search" src={magnifyingGlass} alt="" />
            </span>
          </div>

          <div className="filter-container">
            <button
              type="button"
              className={`in-stock-toggle ${showOnlyAvailable ? "active" : ""}`}
              aria-pressed={showOnlyAvailable}
              onClick={handleAvailableChange}
            >
              <FontAwesomeIcon
                icon={showOnlyAvailable ? faSquareCheck : faSquare}
                className="in-stock-toggle-icon"
              />
              <span className="in-stock-toggle-label">In stock only</span>
            </button>
            <label className="visually-hidden" htmlFor="store-sort">
              Sort plants
            </label>
            <select
              id="store-sort"
              className="sort-select"
              name="sort"
              value={sortType}
              onChange={handleSortChange}
            >
              <option value="alphabetical">A-Z</option>
              <option value="priceLowHigh">Price Low to High</option>
            </select>
          </div>
        </div>

        <div className="category-select-wrap">
          <label className="visually-hidden" htmlFor="store-category">
            Plant category
          </label>
          <select
            id="store-category"
            className="category-select"
            value={storeTab}
            onChange={(event) => setStoreTab(event.target.value)}
          >
            {CATEGORIES.map((tabName) => (
              <option key={tabName} value={tabName}>
                {tabName}
              </option>
            ))}
          </select>
        </div>

        <div
          className="category-chips"
          role="group"
          aria-label="Plant categories"
        >
          {CATEGORIES.map((tabName) => (
            <button
              key={tabName}
              type="button"
              className={`category-chip ${storeTab === tabName ? "active" : ""}`}
              aria-pressed={storeTab === tabName}
              onClick={() => setStoreTab(tabName)}
            >
              {tabName}
            </button>
          ))}
        </div>
      </div>

      {!hasMatches && (
        <div className="no-matches">
          <p>No plants match this search or filter.</p>
          <Button type="button" variant="secondary" onClick={clearFilters}>
            Clear search and filters
          </Button>
        </div>
      )}

      {hasMatches && storeTab !== "Fruit Trees" && (
        <div className="cards-container">
          {filteredAndSortedProducts.map((product) => (
            <StoreCard
              key={product.title}
              productInfo={product}
              onCardClick={handleCardClick}
            />
          ))}
        </div>
      )}

      {hasMatches &&
        storeTab === "Fruit Trees" &&
        fruitBaskets.map(({ key, products }) => (
          <div key={key} className="fruit-basket">
            <h2 className="basket-title">{key}</h2>
            <div className="cards-container">
              {products.map((product) => (
                <StoreCard
                  key={`${key}-${product.title}`}
                  productInfo={product}
                  onCardClick={handleCardClick}
                />
              ))}
            </div>
          </div>
        ))}

      {activeProduct && (
        <Modal product={activeProduct} onClose={handleCloseModal} />
      )}
    </div>
  );
};

export default memo(Shopping);

class Product {
  constructor(title, items, imagePath = null) {
    this.title = title;
    this.imagePath = imagePath;
    this.items = items;

    const firstItem = items[0];
    this.price = firstItem.Price;
    this.inStock = firstItem.Inventory > 0;
    this.description = firstItem.Description;
    this.size = firstItem.Size;
    this.rootstock = firstItem.Rootstock;
    this.pollination = firstItem.Pollination;
    this.form = firstItem.Form;

    this.hasAnyInStock = items.some((item) => item.Inventory > 0);

    this.availableSizes = items.map((item) => ({
      size: item.Size,
      price: item.Price,
      inventory: item.Inventory,
      inStock: item.Inventory > 0,
      rootstock: item.Rootstock,
      pollination: item.Pollination,
      form: item.Form,
      description: item.Description,
    }));
  }

  getItemForSize(size) {
    return this.items.find((item) => item.Size === size) || this.items[0];
  }
}
