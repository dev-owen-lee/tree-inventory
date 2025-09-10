const fs = require("fs").promises;
const path = require("path");
const process = require("process");
const { google } = require("googleapis");

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

/**
 * Reads previously authorized credentials from environment variable.
 * Note: This is kept for potential future OAuth usage, but currently using service account.
 *
 * @return {Promise<OAuth2Client|null>}
 */
async function loadSavedCredentialsIfExist() {
  try {
    const tokenJson = process.env.GOOGLE_TOKEN;
    if (!tokenJson) {
      return null;
    }
    const credentials = JSON.parse(tokenJson);
    return google.auth.fromJSON(credentials);
  } catch (err) {
    return null;
  }
}

/**
 * Load or request authorization to call APIs.
 * Uses service account authentication for Google Sheets API.
 */
// const googleServiceAccount = {
//   type: "service_account",
//   project_id: "maplegrove-407411",
//   private_key_id: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_ID,
//   private_key: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
//   client_email: process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL,
//   client_id: process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_ID,
//   auth_uri: "https://accounts.google.com/o/oauth2/auth",
//   token_uri: "https://oauth2.googleapis.com/token",
//   auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
//   client_x509_cert_url:
//     "https://www.googleapis.com/robot/v1/metadata/x509/maple-grove-test%40maplegrove-407411.iam.gserviceaccount.com",
//   universe_domain: "googleapis.com",
// };
async function authorize() {
  // Try to load existing token first
  let client = await loadSavedCredentialsIfExist();
  if (client) {
    return client;
  }

  // Get service account credentials from environment variable
  // Try base64 encoded version first, then fall back to direct JSON
  let serviceAccountJson =
    process.env.GOOGLE_SERVICE_ACCOUNT_B64 ||
    process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT or GOOGLE_SERVICE_ACCOUNT_B64 environment variable is not set"
    );
  }

  let serviceAccount;
  try {
    // Check if it's base64 encoded
    if (process.env.GOOGLE_SERVICE_ACCOUNT_B64) {
      console.log("Using base64 encoded service account");
      const jsonString = Buffer.from(serviceAccountJson, "base64").toString(
        "utf8"
      );
      serviceAccount = JSON.parse(jsonString);
    } else {
      console.log("Using direct JSON service account");
      serviceAccount = JSON.parse(serviceAccountJson);
    }
    console.log("Service account loaded successfully");
  } catch (error) {
    console.error("Failed to parse service account:", error.message);
    throw error;
  }

  // Debug: Log the service account email being used
  console.log("Service account email:", serviceAccount.client_email);

  // Create JWT auth client for service account
  const auth = new google.auth.JWT(
    serviceAccount.client_email,
    null,
    serviceAccount.private_key,
    SCOPES
  );
  // Authorize the client
  await auth.authorize();

  return auth;
}

async function dataToObjects(data) {
  // Handle empty data case
  if (!data || data.length === 0) {
    return [];
  }

  // Assuming the first row of your data contains the headers
  const headers = data[0];
  const products = data.slice(1).map((row) => {
    let product = {};
    headers.forEach((header, index) => {
      product[header] = row[index];
    });
    return product;
  });

  return products;
}
// (kind of gross) Function to transform the data from google sheets which is in Array[Array] to the nested object format used in redux state object
async function organizeData(data) {
  const organizedData = {};
  let currentCategory = "";
  let currentSubcategory = "";
  let isDirectItemUnderCategory = false;

  data.forEach((item) => {
    // Check if the item is a main category (all uppercase)
    if (item.Variety === item.Variety.toUpperCase()) {
      currentCategory = item.Variety.toLowerCase();
      organizedData[currentCategory] = {};
      currentSubcategory = "";
      isDirectItemUnderCategory = true;
    } else if (currentCategory) {
      // Check if the item is a subcategory (not a detailed item)
      if (Object.values(item).some((value) => value === undefined)) {
        currentSubcategory = item.Variety.toLowerCase().trim();
        organizedData[currentCategory][currentSubcategory] = [];
        isDirectItemUnderCategory = false;
      } else if (currentSubcategory) {
        // This is an item under the current subcategory
        organizedData[currentCategory][currentSubcategory].push(item);
        isDirectItemUnderCategory = false;
      } else if (isDirectItemUnderCategory) {
        // This is a direct item under the main category without subcategories
        if (!Array.isArray(organizedData[currentCategory])) {
          organizedData[currentCategory] = [];
        }
        organizedData[currentCategory].push(item);
      }
    }
  });

  return organizedData;
}

// Function to read store data from google sheets
async function readStore(auth, pageName) {
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM",
    range: pageName,
  });
  let dataAsObjects = await dataToObjects(res.data.values);
  let organizedData = await organizeData(dataAsObjects);
  return organizedData;
}

// Multipurpose function used for fetching pickup locations, etransfers and coupons
async function readDataFromSheet(auth, pageName) {
  const sheets = google.sheets({ version: "v4", auth });
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM",
      range: pageName,
    });
    let dataAsObjects = await dataToObjects(res.data.values);
    return dataAsObjects;
  } catch (error) {
    console.error(`Error reading sheet ${pageName}:`, error.message);
    console.error("Full error:", error);
    throw error;
  }
}

async function getOrderDetails(auth, orderID) {
  const pageName = "Order-Reports";
  const data = await readDataFromSheet(auth, pageName);

  // Filter for the row with the given OrderID
  const orderDetails = data.find((row) => row["Order ID"] === orderID);
  return orderDetails || null; // Return the row, or null if not found
}

// This function removes pending etransfers from google sheets when confirmed on front end
async function confirmOrders(auth, pageName, ordersToRemove) {
  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM";

  try {
    //retrieve spreadsheet meta data
    const spreadsheet = await sheets.spreadsheets.get({
      spreadsheetId,
      includeGridData: false,
    });

    // Find the sheetId of the given pageName
    const sheet = spreadsheet.data.sheets.find(
      (s) => s.properties.title === pageName
    );
    if (!sheet) {
      throw new Error(`Sheet "${pageName}" not found`);
    }
    const sheetId = sheet.properties.sheetId;

    // Read the existing data
    const readRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: pageName,
    });
    let existingData = readRes.data.values || [];

    // Find the indices of rows to remove
    let rowsToDelete = [];
    existingData.forEach((row, index) => {
      if (ordersToRemove.some((order) => order["Order ID"] === row[7])) {
        rowsToDelete.push(index + 1);
      }
    });

    //sort so that rows shifting up dont interfere with batch deletes
    rowsToDelete.sort((a, b) => b - a);

    // Create requests for each row to delete
    let requests = rowsToDelete.map((rowIndex) => ({
      deleteDimension: {
        range: {
          sheetId: sheetId,
          dimension: "ROWS",
          startIndex: rowIndex - 1,
          endIndex: rowIndex,
        },
      },
    }));

    // Send batchUpdate to delete rows
    if (requests.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        resource: {
          requests: requests,
        },
      });
    } else {
    }
  } catch (error) {
    console.error("The API returned an error: " + error);
  }
}

// Triggered by: Remove button in pending etransfer table > Admin
// Function very similar to confirm orders but only removes one row at a time and will re-adjust inventory to stop saving items for buyer
async function removeOrder(auth, pageName, orderID) {
  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM";

  try {
    // Find the sheetId of the given pageName
    const sheet = (
      await sheets.spreadsheets.get({ spreadsheetId })
    ).data.sheets.find((s) => s.properties.title === pageName);
    if (!sheet) {
      throw new Error(`Sheet "${pageName}" not found`);
    }
    const sheetId = sheet.properties.sheetId;

    // Read the existing data
    const existingData =
      (
        await sheets.spreadsheets.values.get({
          spreadsheetId,
          range: pageName,
        })
      ).data.values || [];

    // Find the index of the row to remove
    const rowIndex = existingData.findIndex((row) => row[7] === orderID);
    if (rowIndex === -1) {
      return; //orders not found
    }

    // Create request to delete the row
    const request = {
      deleteDimension: {
        range: {
          sheetId: sheetId,
          dimension: "ROWS",
          startIndex: rowIndex,
          endIndex: rowIndex + 1,
        },
      },
    };

    // Send batchUpdate to delete the row
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      resource: {
        requests: [request],
      },
    });
  } catch (error) {
    console.error("The API returned an error: " + error);
  }
}

// This is a function that finds the first empty row in <pageName> and appends <values>
async function appendData(auth, pageName, values) {
  const sheets = google.sheets({ version: "v4", auth });

  // 'A:A' indicates that we're checking the first column for the first empty row
  const range = `${pageName}!A:A`;

  try {
    // Get the values in the first column of the sheet
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM",
      range: range,
    });

    // Find the first empty row based on the first column
    const firstEmptyRow = res.data.values ? res.data.values.length + 1 : 1;

    // Now that we have the first empty row, prepare the range to write
    const writeRange = `${pageName}!A${firstEmptyRow}`;

    // Append the data to the first empty row
    await sheets.spreadsheets.values.update({
      spreadsheetId: "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM",
      range: writeRange,
      valueInputOption: "USER_ENTERED",
      resource: {
        values: [values],
      },
    });

    //Data written to row ${firstEmptyRow} of ${pageName}
  } catch (error) {
    console.error("The API returned an error: " + error);
  }
}

// Function to make alterations to the inventory of items in the store tab
// @param itemsPurchased = {title: 3, "title|size": 4} reduceInventory = true
async function updateInventory(auth, itemsPurchased, reduceInventory) {
  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = "1IZ6oZOa7XAHnQV0ZNSGX9aujS6ugAwc_rUjcGESuYmM";
  const storePageName = "Store";

  try {
    console.log("Backend received inventory update request:", {
      itemsPurchased,
      reduceInventory,
    });

    // Step 1: Read the current inventory
    const range = `${storePageName}!A:Z`; // Adjust the range as necessary
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: range,
    });
    let inventoryData = response.data.values;

    // Find column indices dynamically
    const headers = inventoryData[0];
    const varietyIndex = headers.findIndex(
      (h) => h && h.toLowerCase().includes("variety")
    );
    const sizeIndex = headers.findIndex(
      (h) => h && h.toLowerCase().includes("size")
    );
    const inventoryIndex = headers.findIndex(
      (h) => h && h.toLowerCase().includes("inventory")
    );

    let updatesMade = 0;

    // Step 2: Update inventory
    inventoryData.forEach((row, rowIndex) => {
      // Skip header row
      if (rowIndex === 0) return;

      const variety = row[varietyIndex];
      const size = row[sizeIndex];
      const currentInventoryIndex = inventoryIndex;

      // Skip empty rows or category headers
      if (!variety || variety === variety.toUpperCase()) return;

      // Check for exact match with title|size format first
      const titleSizeKey = `${variety}|${size}`;

      if (itemsPurchased[titleSizeKey]) {
        const quantityChange = itemsPurchased[titleSizeKey];
        const currentInventory = parseInt(row[currentInventoryIndex], 10) || 0;
        const newInventory = reduceInventory
          ? currentInventory - quantityChange
          : currentInventory + quantityChange;

        row[currentInventoryIndex] = newInventory;
        updatesMade++;
      }
      // Fallback to title-only match for backward compatibility
      else if (itemsPurchased[variety]) {
        const quantityChange = itemsPurchased[variety];
        const currentInventory = parseInt(row[currentInventoryIndex], 10) || 0;
        const newInventory = reduceInventory
          ? currentInventory - quantityChange
          : currentInventory + quantityChange;

        row[currentInventoryIndex] = newInventory;
        updatesMade++;
      }
    });

    // Step 3: Write back to Google Sheets
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: range,
      valueInputOption: "USER_ENTERED",
      resource: {
        values: inventoryData,
      },
    });

    console.log("Inventory update completed successfully");
  } catch (error) {
    console.error("Error updating inventory:", error);
  }
}

module.exports = {
  updateInventory,
  appendData,
  readStore,
  getOrderDetails,
  readDataFromSheet,
  confirmOrders,
  removeOrder,
  authorize,
};
