const crypto = require("crypto");

function randomInt(min, max) {
  const floorMin = Math.ceil(min);
  const floorMax = Math.floor(max);
  return Math.floor(Math.random() * (floorMax - floorMin + 1)) + floorMin;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hashText(text) {
  return crypto.createHash("sha1").update(text || "").digest("hex");
}

function createId(prefix = "evt") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeFileName(value) {
  return String(value).replace(/[^a-z0-9._-]/gi, "_");
}

module.exports = {
  randomInt,
  sleep,
  hashText,
  createId,
  sanitizeFileName,
};
