/**
 * Encode a GCP service-account JSON file for Heroku GOOGLE_SERVICE_ACCOUNT_B64.
 * Usage: node scripts/encode-service-account.js C:\path\to\key.json
 */
const fs = require("fs");
const path = process.argv[2];

if (!path) {
  console.error("Usage: node scripts/encode-service-account.js <path-to-key.json>");
  process.exit(1);
}

const json = fs.readFileSync(path, "utf8");
JSON.parse(json);
const b64 = Buffer.from(json, "utf8").toString("base64");

const outPath = path.replace(/\.json$/i, "") + ".b64.txt";
fs.writeFileSync(outPath, b64, "utf8");

console.log("Wrote:", outPath);
console.log("Base64 length:", b64.length, "(expect roughly 2500–3500)");