const express = require("express");
const router = express.Router();
const {
  registerBusiness,
  listServiceTypes,
  createServiceTypes,
  updateBusiness,
  deleteBusiness,
} = require("../controllers/businessController");
const { uploadBusinessImage } = require("../controllers/uploadController");
const authMiddleware = require("../middleware/authMiddleware");
const businessContextMiddleware = require("../middleware/businessContextMiddleware");
const requireVerifiedEmail = require("../middleware/requireVerifiedEmail");
const { requireOwner } = require("../utils/teamAccess");

router.get("/v1/getservicetypes", listServiceTypes);
router.post("/v1/createServiceTypes", authMiddleware, requireVerifiedEmail, createServiceTypes);
router.post("/v1/upload-business-image", authMiddleware, requireVerifiedEmail, uploadBusinessImage);
router.post("/v1/registerBusiness", authMiddleware, requireVerifiedEmail, registerBusiness);
router.patch(
  "/v1/updateBusiness",
  authMiddleware,
  businessContextMiddleware,
  requireOwner,
  updateBusiness,
);
router.delete(
  "/v1/deleteBusiness",
  authMiddleware,
  businessContextMiddleware,
  requireOwner,
  deleteBusiness,
);

module.exports = router;
