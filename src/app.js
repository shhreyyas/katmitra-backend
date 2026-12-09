const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

const app = express();

// Behind a reverse proxy (Render, Railway, nginx…), set TRUST_PROXY to the number
// of proxy hops so req.ip — and the IP-based rate limits — see the real client.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isFinite(hops) ? hops : process.env.TRUST_PROXY);
}

// Middleware
// Browsers may only call the API from KatMitra's own sites. The mobile app sends
// no Origin header, so CORS doesn't affect it. Override with a comma-separated
// CORS_ORIGINS (e.g. to add a Vercel preview URL).
const DEFAULT_CORS_ORIGINS = [
  "https://katmitra.com",
  "https://www.katmitra.com",
  "http://localhost:8080",
];
const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
  : DEFAULT_CORS_ORIGINS;

// Images under /uploads and /category-icons are shown by the web admin on another origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({
  origin: corsOrigins,
  exposedHeaders: ["x-refreshed-token"],
}));

// Image uploads, business logos and admin bulk import carry large bodies; every
// other route is capped at 1MB. The first parser to read a body wins, so the
// large-body routes must be registered before the general one.
const LARGE_BODY_ROUTES = [
  "/api/v1/upload-profile-image",
  "/api/v1/upload-business-image",
  "/api/v1/upload-menu-image",
  "/api/v1/registerBusiness",
  "/api/v1/updateBusiness",
  "/api/v1/user/profile",
  "/api/admin/v1/bulk-import",
];
app.use(LARGE_BODY_ROUTES, express.json({ limit: "15mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
// Express 5: req.body stays undefined if Content-Type is not parsed or body is empty;
// normalize so route handlers can destructure without throwing.
app.use((req, _res, next) => {
  if (req.body === undefined || req.body === null) {
    req.body = {};
  }
  next();
});
app.use(
  "/uploads",
  express.static(path.join(__dirname, "..", "uploads")),
);
// Bundled menu-category icons (committed in public/category-icons, see scripts/setCategoryIcons.js).
app.use(
  "/category-icons",
  express.static(path.join(__dirname, "..", "public", "category-icons"), {
    maxAge: "30d",
  }),
);

// Routes (see test.md — paths under /api)
const authRoutes = require("./routes/authRoutes");
app.use("/api", authRoutes);

const businessRoutes = require("./routes/businessRoutes");
app.use("/api", businessRoutes);

const menuRoutes = require("./routes/menuRoutes");
app.use("/api", menuRoutes);

const categoryRoutes = require("./routes/categoryRoutes");
app.use("/api", categoryRoutes);

const bookingRoutes = require("./routes/bookingRoutes");
app.use("/api", bookingRoutes);

const dishRoutes = require("./routes/dishRoutes");
app.use("/api", dishRoutes);

const quotationRoutes = require("./routes/quotationRoutes");
app.use("/api", quotationRoutes);

const contactRoutes = require("./routes/contactRoutes");
app.use("/api", contactRoutes);

const appVersionRoutes = require("./routes/appVersionRoutes");
app.use("/api", appVersionRoutes);

const supplyRoutes = require("./routes/supplyRoutes");
app.use("/api", supplyRoutes);

const staffRoutes = require("./routes/staffRoutes");
app.use("/api", staffRoutes);

const extraServiceRoutes = require("./routes/extraServiceRoutes");
app.use("/api", extraServiceRoutes);

const notificationRoutes = require("./routes/notificationRoutes");
app.use("/api", notificationRoutes);

const teamRoutes = require("./routes/teamRoutes");
app.use("/api", teamRoutes);

const adminRoutes = require("./routes/adminRoutes");
app.use("/api", adminRoutes);

// Test Route
app.get("/", (req, res) => {
  res.send("Catering API Running");
});

module.exports = app;
