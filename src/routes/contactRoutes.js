const express = require("express");
const router = express.Router();
const { submitContact } = require("../controllers/contactController");

const { contactLimiter } = require("../middleware/rateLimit");

router.post("/v1/contact-us", contactLimiter, submitContact);
router.post("/contact-us", contactLimiter, submitContact);

module.exports = router;
