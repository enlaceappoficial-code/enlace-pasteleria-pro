const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");

const dbRel = process.env.DATABASE_PATH || "./data/pasteleria.db";
const dbFile = path.resolve(__dirname, "..", dbRel);
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new DatabaseSync(dbFile);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

function cuid() {
  return "c" + Date.now().toString(36) + crypto.randomBytes(6).toString("hex");
}

function nowIso() {
  return new Date().toISOString();
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY,
      appId TEXT NOT NULL DEFAULT 'PASTELERIA',
      businessType TEXT NOT NULL DEFAULT 'pasteleria_panaderia',
      planId TEXT NOT NULL DEFAULT 'PRO',
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      phone TEXT,
      instagram TEXT,
      city TEXT DEFAULT 'La Serena, Chile',
      logoUrl TEXT,
      electricityKwhCost REAL NOT NULL DEFAULT 240,
      gasKgCost REAL NOT NULL DEFAULT 1850,
      hourlyLaborRate REAL NOT NULL DEFAULT 4500,
      monthlyWorkHours REAL NOT NULL DEFAULT 120,
      defaultMarginPct REAL NOT NULL DEFAULT 50,
      wholesaleMarginPct REAL NOT NULL DEFAULT 32,
      premiumMarginPct REAL NOT NULL DEFAULT 65,
      includeVat INTEGER NOT NULL DEFAULT 0,
      enlaceProfileId TEXT,
      enlaceTokenApp TEXT,
      enlaceDisponible INTEGER NOT NULL DEFAULT 0,
      enlaceMsg TEXT NOT NULL DEFAULT 'Recién horneado disponible hoy',
      enlaceLastSyncAt TEXT,
      bankName TEXT,
      bankAccountType TEXT,
      bankAccountNumber TEXT,
      bankRut TEXT,
      bankOwnerName TEXT,
      shoppingChecksJson TEXT NOT NULL DEFAULT '{}',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      fullName TEXT,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'secos',
      purchaseQty REAL NOT NULL DEFAULT 1000,
      purchaseUnit TEXT NOT NULL DEFAULT 'g',
      baseUnit TEXT NOT NULL DEFAULT 'g',
      purchasePrice REAL NOT NULL DEFAULT 0,
      wastePct REAL NOT NULL DEFAULT 0,
      stockQty REAL NOT NULL DEFAULT 0,
      supplier TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_ingredients_shop ON ingredients(shopId);

    CREATE TABLE IF NOT EXISTS equipment (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      name TEXT NOT NULL,
      energyType TEXT NOT NULL DEFAULT 'electricidad',
      powerKw REAL NOT NULL DEFAULT 0,
      gasGramsPerHour REAL NOT NULL DEFAULT 0,
      purchasePrice REAL NOT NULL DEFAULT 0,
      usefulLifeHours REAL NOT NULL DEFAULT 3000,
      extraCostPerHour REAL NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_equipment_shop ON equipment(shopId);

    CREATE TABLE IF NOT EXISTS monthly_expenses (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      nombre TEXT NOT NULL,
      categoria TEXT NOT NULL DEFAULT 'servicios_basicos',
      monto REAL NOT NULL DEFAULT 0,
      activo INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_shop ON monthly_expenses(shopId);

    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Tortas y Pasteles',
      description TEXT,
      stepsText TEXT,
      tipsText TEXT,
      photoUrl TEXT,
      yieldQty REAL NOT NULL DEFAULT 1,
      yieldUnit TEXT NOT NULL DEFAULT 'porciones',
      prepMinutes REAL NOT NULL DEFAULT 45,
      bakeMinutes REAL NOT NULL DEFAULT 35,
      customMarginPct REAL,
      finalSalePrice REAL,
      isPublicCatalog INTEGER NOT NULL DEFAULT 1,
      isPublicRecipe INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_recipes_shop ON recipes(shopId);

    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id TEXT PRIMARY KEY,
      recipeId TEXT NOT NULL,
      ingredientId TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT 'g',
      note TEXT,
      isPackaging INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (recipeId) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (ingredientId) REFERENCES ingredients(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_ri_recipe ON recipe_ingredients(recipeId);

    CREATE TABLE IF NOT EXISTS recipe_equipment (
      id TEXT PRIMARY KEY,
      recipeId TEXT NOT NULL,
      equipmentId TEXT NOT NULL,
      minutesUsed REAL NOT NULL DEFAULT 30,
      FOREIGN KEY (recipeId) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (equipmentId) REFERENCES equipment(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_re_recipe ON recipe_equipment(recipeId);

    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      clientName TEXT NOT NULL,
      clientPhone TEXT,
      eventDate TEXT,
      itemsJson TEXT NOT NULL DEFAULT '[]',
      extraDecor REAL NOT NULL DEFAULT 0,
      deliveryFee REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      totalCost REAL NOT NULL DEFAULT 0,
      totalPrice REAL NOT NULL DEFAULT 0,
      depositPct REAL NOT NULL DEFAULT 50,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'PENDIENTE',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_quotes_shop ON quotes(shopId);

    CREATE TABLE IF NOT EXISTS enlace_outbox (
      id TEXT PRIMARY KEY,
      shopId TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'POST',
      body TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'PENDING',
      attempts INTEGER NOT NULL DEFAULT 0,
      nextAttemptAt TEXT NOT NULL,
      lastError TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (shopId) REFERENCES shops(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_outbox_pending ON enlace_outbox(status, nextAttemptAt);
  `);
}

initSchema();

function runInTransaction(fn) {
  db.exec("BEGIN");
  try {
    const res = fn();
    db.exec("COMMIT");
    return res;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = { db, cuid, nowIso, runInTransaction };
