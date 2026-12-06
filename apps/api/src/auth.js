const bcrypt = require("bcryptjs");
const { db } = require("./db");

async function verifyLogin(email, password) {
  const normalized = String(email || "").trim().toLowerCase();
  const user = db.prepare("SELECT * FROM admin_users WHERE lower(email) = ?").get(normalized);
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return null;
  return {
    id: user.id,
    shopId: user.shopId,
    email: user.email,
    fullName: user.fullName || "",
  };
}

function requireAuth(req, res, next) {
  if (!req.session?.adminUserId || !req.session?.shopId) {
    res.status(401).json({ error: "NO_AUTH" });
    return;
  }
  const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(req.session.shopId);
  if (!shop) {
    req.session = null;
    res.status(401).json({ error: "SHOP_NOT_FOUND" });
    return;
  }
  req.shop = shop;
  next();
}

module.exports = { verifyLogin, requireAuth };
