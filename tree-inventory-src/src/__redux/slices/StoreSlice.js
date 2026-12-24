import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { emptyStoreData } from "../BaseStoreData";
import { lookupCoupon } from "../../components/api/api";
import { loadCartState } from "../../utility/cartStorage";
import {
  couponsValidForCart,
  isCouponValidForCart,
} from "../../utility/couponCart";
export const fetchStoreData = createAsyncThunk(
  "storeData/fetchStoreData",
  async () => {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/store-data`,
    );
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    const data = await response.json();
    return data;
  },
);
export const fetchPickupLocations = createAsyncThunk(
  "storeData/fetchPickupLocations",
  async () => {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/pickup-locations`,
    );
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    const data = await response.json();
    return data;
  },
);

export const fetchValidCoupons = createAsyncThunk(
  "storeData/fetchValidCoupons",
  async () => {
    const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/google-sheets/valid-coupons`,
    );
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    const couponsRaw = await response.json();
    let coupons = [];
    couponsRaw.forEach((couponData) => {
      coupons.push(mapCouponFromSheet(couponData));
    });
    return coupons;
  },
);

const restoredCart = loadCartState();

function dropInvalidCoupons(state) {
  state.appliedCoupons = couponsValidForCart(
    state.cartContents,
    state.appliedCoupons,
  );
}

export const revalidateRestoredCoupons = createAsyncThunk(
  "storeData/revalidateRestoredCoupons",
  async (_, { getState }) => {
    const { appliedCoupons, cartContents } = getState().storeSlice;
    const startingCodes = appliedCoupons.map((coupon) => coupon.code);

    if (startingCodes.length === 0) {
      return { startingCodes, kept: [], lookupFailed: false };
    }

    const kept = [];
    try {
      for (const coupon of appliedCoupons) {
        const couponData = await lookupCoupon(coupon.code);
        if (!couponData) {
          continue;
        }
        const mapped = mapCouponFromSheet(couponData);
        if (isCouponValidForCart(cartContents, mapped.whenBuying)) {
          kept.push(mapped);
        }
      }
    } catch (error) {
      return { startingCodes, kept: [], lookupFailed: true };
    }

    return { startingCodes, kept, lookupFailed: false };
  },
);

export const storeSlice = createSlice({
  name: "storeData",
  initialState: {
    googleSheetData: emptyStoreData,
    pickupLocations: [],
    validCoupons: [],
    cartContents: restoredCart.cartContents,
    appliedCoupons: couponsValidForCart(
      restoredCart.cartContents,
      restoredCart.appliedCoupons,
    ),
    numItemsInCart: restoredCart.numItemsInCart,
    status: "idle",
    storeDataStatus: "idle",
  },
  reducers: {
    changeAppliedCoupon: (state, action) => {
      state.appliedCoupons = action.payload;
    },
    addToCart: (state, action) => {
      // make sure that there is inventory of the item before adding it to the cart
      const existingItem = state.cartContents.find(
        (item) =>
          item.title === action.payload.title &&
          item.size === action.payload.size,
      );
      if (existingItem) {
        // increment
        existingItem.numInCart =
          (existingItem.numInCart || 0) + action.payload.numInCart;
        state.numItemsInCart += action.payload.numInCart;
      } else {
        // add new item to cart
        const newItem = { ...action.payload };
        state.numItemsInCart += action.payload.numInCart;
        state.cartContents.push(newItem);
      }
      dropInvalidCoupons(state);
    },
    removeFromCart: (state, action) => {
      const originalLength = state.cartContents.reduce(
        (sum, product) => sum + product.numInCart,
        0,
      );

      // Handle both old format (string) and new format (object with title and size)
      if (typeof action.payload === "string") {
        // Legacy support - remove all items with this title
        state.cartContents = state.cartContents.filter(
          (product) => product.title !== action.payload,
        );
      } else {
        // New format - remove specific title and size combination
        state.cartContents = state.cartContents.filter(
          (product) =>
            !(
              product.title === action.payload.title &&
              product.size === action.payload.size
            ),
        );
      }

      const newLength = state.cartContents.reduce(
        (sum, product) => sum + product.numInCart,
        0,
      );

      let numItemsRemoved = originalLength - newLength;
      state.numItemsInCart -= numItemsRemoved;
      dropInvalidCoupons(state);
    },
    clearCart: (state, action) => {
      state.cartContents = [];
      state.numItemsInCart = 0;
      state.appliedCoupons = [];
    },
    updateCartItemQuantity: (state, action) => {
      const { title, size, newQuantity } = action.payload;
      const product = state.cartContents.find(
        (product) => product.title === title && product.size === size,
      );
      if (product) {
        let oldQuantity = product.numInCart;
        product.numInCart = newQuantity;
        state.numItemsInCart = state.numItemsInCart - oldQuantity + newQuantity;
      }
      dropInvalidCoupons(state);
    },
  },
  extraReducers: (builder) => {
    builder
      // STORE DATA
      .addCase(fetchStoreData.pending, (state) => {
        state.status = "loading";
        state.storeDataStatus = "loading";
      })
      .addCase(fetchStoreData.fulfilled, (state, action) => {
        state.googleSheetData = action.payload;
        state.status = "succeeded";
        state.storeDataStatus = "succeeded";
      })
      .addCase(fetchStoreData.rejected, (state) => {
        state.googleSheetData = emptyStoreData;
        state.status = "failed";
        state.storeDataStatus = "failed";
      })
      // PICKUP LOCATIONS
      .addCase(fetchPickupLocations.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchPickupLocations.fulfilled, (state, action) => {
        state.pickupLocations = action.payload;
        state.status = "succeeded";
      })
      .addCase(fetchPickupLocations.rejected, (state) => {
        state.status = "failed";
      })
      // COUPONS
      .addCase(fetchValidCoupons.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchValidCoupons.fulfilled, (state, action) => {
        state.validCoupons = action.payload;
        state.status = "succeeded";
      })
      .addCase(fetchValidCoupons.rejected, (state) => {
        state.status = "failed";
      })
      .addCase(revalidateRestoredCoupons.fulfilled, (state, action) => {
        const { startingCodes, kept, lookupFailed } = action.payload;
        const starting = new Set(startingCodes);

        if (lookupFailed) {
          state.appliedCoupons = state.appliedCoupons.filter(
            (coupon) => !starting.has(coupon.code),
          );
          return;
        }

        const keptByCode = new Map(kept.map((coupon) => [coupon.code, coupon]));
        state.appliedCoupons = state.appliedCoupons.flatMap((coupon) => {
          if (!starting.has(coupon.code)) {
            return [coupon];
          }
          const fresh = keptByCode.get(coupon.code);
          return fresh &&
            isCouponValidForCart(state.cartContents, fresh.whenBuying)
            ? [fresh]
            : [];
        });
      });
  },
});

// Selector to get the raw data from the store
// const selectRawStoreData = (state) => state.storeSlice.googleSheetData;

// // Memoized selector for a specific part of the store data
// export const selectFruitTrees = createSelector(
//   [selectRawStoreData],
//   (googleSheetData) => googleSheetData["fruit trees"] || {}
// );

// Export actions
export const {
  addToCart,
  changeAppliedCoupon,
  removeFromCart,
  updateCartItemQuantity,
  getValidCoupons,
  clearCart,
} = storeSlice.actions;

// Export reducer
export default storeSlice.reducer;

// helper function to translate coupon string into an array of arrays
function stringToArrayOfArrays(str) {
  if (!str || str.trim() === "") {
    return [];
  }

  return str.split("\nAND \n").map((group) => group.split(", "));
}

export function mapCouponFromSheet(couponData) {
  return {
    code: couponData["CODE"],
    whenBuying: stringToArrayOfArrays(couponData["WHEN BUYING"]),
    dollarsSaved: couponData["DOLLARS SAVED"],
    description: couponData["DESCRIPTION"],
    isAdvertised: couponData["ADVERTISED"],
  };
}
