const crypto = require("crypto");

const COOKIE_NAME = "mg_admin_session";
const DEFAULT_SESSION_MS = 12 * 60 * 60 * 1000;

function getSessionMs() {
  const configured = Number(process.env.ADMIN_SESSION_MS);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_SESSION_MS;
}

function getSessionSecret() {
  return process.env.SESSION_SECRET || "";
}

function safeEqual(left, right) {
  const leftHash = crypto.createHash("sha256").update(String(left)).digest();
  const rightHash = crypto.createHash("sha256").update(String(right)).digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

function credentialsMatch(username, password) {
  const expectedUsername = process.env.ADMIN_USERNAME || "";
  const expectedPassword = process.env.ADMIN_PASSWORD || "";
  if (!expectedUsername || !expectedPassword) return false;
  return (
    safeEqual(username || "", expectedUsername) &&
    safeEqual(password || "", expectedPassword)
  );
}

function signSession() {
  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp: Date.now() + getSessionMs() }),
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function readSession(token) {
  if (!token || !getSessionSecret()) return null;
  const [payload, signature] = String(token).split(".");
  if (!payload || !signature) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (session.role !== "admin" || session.exp <= Date.now()) return null;
    return session;
  } catch (error) {
    return null;
  }
}

function cookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: getSessionMs(),
    path: "/",
  };
}

function isAdminRequest(req) {
  return Boolean(readSession(req.cookies?.[COOKIE_NAME]));
}

function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

function requireAdminForPrivateEvents(req, res, next) {
  if (req.query.includePrivate === "true") {
    return requireAdmin(req, res, next);
  }
  next();
}

function setSessionCookie(res) {
  res.cookie(COOKIE_NAME, signSession(), cookieOptions());
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    ...cookieOptions(),
    maxAge: 0,
  });
}

module.exports = {
  credentialsMatch,
  isAdminRequest,
  requireAdmin,
  requireAdminForPrivateEvents,
  setSessionCookie,
  clearSessionCookie,
};
