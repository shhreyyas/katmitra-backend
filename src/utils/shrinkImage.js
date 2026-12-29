const LOGO_MAX_SIDE = 512;

/**
 * Makes a logo small enough to embed in PDFs: at most 512px a side, JPEG unless
 * it has real transparency. Returns the original if it is already small, or if
 * it can't be processed — a large logo is better than a failed upload.
 */
async function shrinkLogo(buffer, type) {
  try {
    // Loaded here so the server still starts if `npm install` was missed.
    const sharp = require("sharp");
    const { width, height } = await sharp(buffer).metadata();
    if (Math.max(width, height) <= LOGO_MAX_SIDE && buffer.length < 100 * 1024) {
      return { buffer, ...type };
    }
    // rotate() applies the camera's orientation before that tag is dropped.
    const resized = sharp(buffer)
      .rotate()
      .resize(LOGO_MAX_SIDE, LOGO_MAX_SIDE, { fit: "inside", withoutEnlargement: true });
    const { isOpaque } = await sharp(buffer).stats();
    const out = isOpaque
      ? { buffer: await resized.jpeg({ quality: 85 }).toBuffer(), mime: "image/jpeg", ext: "jpg" }
      : { buffer: await resized.png().toBuffer(), mime: "image/png", ext: "png" };
    return out.buffer.length < buffer.length ? out : { buffer, ...type };
  } catch (err) {
    console.error("shrinkLogo:", err.message);
    return { buffer, ...type };
  }
}

module.exports = { shrinkLogo };
