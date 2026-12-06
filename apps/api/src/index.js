require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieSession = require("cookie-session");
const bcrypt = require("bcryptjs");
const { z } = require("zod");

const { db, cuid, nowIso, runInTransaction } = require("./db");
const { verifyLogin, requireAuth } = require("./auth");
const {
  normalizeToBase,
  computeIngredientMetrics,
  computeEquipmentMetrics,
  computeFixedOverhead,
  computeRecipeCosting,
  buildShoppingList,
} = require("./costing");
const { seedStarterDataForShop, ensureDemoAccount } = require("./seed");
const { linkShop, unlinkShop, enqueueEvent, processOutboxOnce } = require("./enlace");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "8mb" }));

const corsOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, cb) {
    if (!origin || origin === "null") return cb(null, true);
    if (corsOrigins.length === 0 || corsOrigins.includes(origin)) return cb(null, true);
    if (/^https?:\/\/([a-zA-Z0-9-]+\.)*redenlace\.cl(:\d+)?$/i.test(origin)) return cb(null, true);
    if (/^https?:\/\/([a-zA-Z0-9-]+\.)*pages\.dev$/i.test(origin)) return cb(null, true);
    if (/^https?:\/\/localhost(:\d+)?$/i.test(origin)) return cb(null, true);
    if (/^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

const isProd = process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true";
app.use(
  cookieSession({
    name: "enlace_pasteleria_session",
    secret: process.env.SESSION_SECRET || "enlace-pasteleria-dev-secret",
    httpOnly: true,
    sameSite: process.env.COOKIE_SAMESITE || (isProd ? "none" : "lax"),
    secure: isProd,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  })
);

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function slugify(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function loadShopContext(shopId) {
  const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(shopId);
  const ingredients = db.prepare("SELECT * FROM ingredients WHERE shopId = ? ORDER BY category ASC, name ASC").all(shopId);
  const equipment = db.prepare("SELECT * FROM equipment WHERE shopId = ? ORDER BY name ASC").all(shopId);
  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ? ORDER BY monto DESC").all(shopId);

  const ingredientsMap = new Map(ingredients.map((i) => [i.id, i]));
  const equipmentMap = new Map(equipment.map((e) => [e.id, e]));

  return { shop, ingredients, equipment, expenses, ingredientsMap, equipmentMap };
}

function hydrateRecipe(recipe, ctx, scaleFactor = 1) {
  const items = db.prepare("SELECT * FROM recipe_ingredients WHERE recipeId = ?").all(recipe.id);
  const equipmentUsages = db.prepare("SELECT * FROM recipe_equipment WHERE recipeId = ?").all(recipe.id);
  const costing = computeRecipeCosting({
    recipe,
    items,
    equipmentUsages,
    ingredientsMap: ctx.ingredientsMap,
    equipmentMap: ctx.equipmentMap,
    expenses: ctx.expenses,
    shop: ctx.shop,
    scaleFactor,
  });
  return {
    ...recipe,
    isPublicCatalog: Boolean(recipe.isPublicCatalog),
    isPublicRecipe: Boolean(recipe.isPublicRecipe),
    items,
    equipmentUsages,
    costing,
  };
}

function syncCatalogIfConnected(shopId) {
  const ctx = loadShopContext(shopId);
  if (!ctx.shop?.enlaceTokenApp) return;
  const recipes = db.prepare("SELECT * FROM recipes WHERE shopId = ? AND isPublicCatalog = 1").all(shopId);
  const items = recipes.map((r) => {
    const full = hydrateRecipe(r, ctx, 1);
    return {
      nombre: r.name,
      precio: full.costing.pricing.activeSalePrice,
      disponible: true,
    };
  });
  enqueueEvent({ shopId, action: "sync-catalogo", data: { items } });
}

// ─── SALUD ───────────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ ok: true, app: "enlace-pasteleria-pro" });
});

// ─── AUTENTICACIÓN MULTIUSUARIO ─────────────────────────────────────────────
app.post(
  "/api/auth/login",
  asyncHandler(async (req, res) => {
    const body = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }).parse(req.body);

    const user = await verifyLogin(body.email, body.password);
    if (!user) {
      res.status(401).json({ error: "INVALID_CREDENTIALS" });
      return;
    }
    req.session.adminUserId = user.id;
    req.session.shopId = user.shopId;
    const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(user.shopId);
    res.json({ ok: true, user, shop });
  })
);

app.post(
  "/api/auth/register",
  asyncHandler(async (req, res) => {
    const body = z.object({
      fullName: z.string().min(2).optional().default("Emprendedora"),
      shopName: z.string().min(2),
      slug: z.string().min(2).optional(),
      businessType: z.string().optional().default("pasteleria_panaderia"),
      phone: z.string().optional().default(""),
      instagram: z.string().optional().default(""),
      city: z.string().optional().default("Chile"),
      email: z.string().email(),
      password: z.string().min(6),
      loadStarterKit: z.boolean().optional().default(true),
    }).parse(req.body);

    const emailClean = body.email.trim().toLowerCase();
    const existingEmail = db.prepare("SELECT id FROM admin_users WHERE lower(email) = ?").get(emailClean);
    if (existingEmail) {
      res.status(400).json({ error: "EMAIL_EXISTS" });
      return;
    }

    let baseSlug = slugify(body.slug || body.shopName) || "mi-pasteleria";
    const existingSlug = db.prepare("SELECT id FROM shops WHERE slug = ?").get(baseSlug);
    if (existingSlug) {
      res.status(400).json({ error: "SLUG_EXISTS", suggestedSlug: `${baseSlug}-${Math.floor(10 + Math.random() * 89)}` });
      return;
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const now = nowIso();
    const shopId = cuid();
    const userId = cuid();

    runInTransaction(() => {
      db.prepare(`
        INSERT INTO shops (id, appId, businessType, planId, name, slug, phone, instagram, city, createdAt, updatedAt)
        VALUES (?, 'PASTELERIA', ?, 'PRO', ?, ?, ?, ?, ?, ?, ?)
      `).run(shopId, body.businessType, body.shopName.trim(), baseSlug, body.phone.trim(), body.instagram.trim(), body.city.trim(), now, now);

      db.prepare(`
        INSERT INTO admin_users (id, shopId, fullName, email, passwordHash, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, shopId, body.fullName.trim(), emailClean, passwordHash, now, now);

      if (body.loadStarterKit) {
        seedStarterDataForShop(shopId);
      }
    });

    req.session.adminUserId = userId;
    req.session.shopId = shopId;
    const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(shopId);
    res.json({ ok: true, user: { id: userId, email: emailClean, fullName: body.fullName }, shop });
  })
);

app.post("/api/auth/logout", (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

app.get("/api/me", (req, res) => {
  if (!req.session?.adminUserId || !req.session?.shopId) {
    res.status(401).json({ error: "NO_AUTH" });
    return;
  }
  const user = db.prepare("SELECT id, shopId, fullName, email FROM admin_users WHERE id = ?").get(req.session.adminUserId);
  const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(req.session.shopId);
  if (!user || !shop) {
    req.session = null;
    res.status(401).json({ error: "NO_AUTH" });
    return;
  }
  res.json({ ok: true, user, shop });
});

// ─── CONFIGURACIÓN DEL TALLER / PASTELERÍA ──────────────────────────────────
app.get("/api/shop", requireAuth, (req, res) => {
  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ?").all(req.shop.id);
  const overhead = computeFixedOverhead(expenses, req.shop);
  res.json({
    shop: {
      ...req.shop,
      includeVat: Boolean(req.shop.includeVat),
      enlaceDisponible: Boolean(req.shop.enlaceDisponible),
    },
    overhead,
  });
});

app.patch("/api/shop", requireAuth, (req, res) => {
  const allowed = [
    "name", "phone", "instagram", "city", "logoUrl", "businessType",
    "electricityKwhCost", "gasKgCost", "hourlyLaborRate", "monthlyWorkHours",
    "defaultMarginPct", "wholesaleMarginPct", "premiumMarginPct", "includeVat",
    "bankName", "bankAccountType", "bankAccountNumber", "bankRut", "bankOwnerName",
  ];
  const updates = [];
  const values = [];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates.push(`${key} = ?`);
      if (key === "includeVat") values.push(req.body[key] ? 1 : 0);
      else values.push(req.body[key]);
    }
  }
  if (updates.length > 0) {
    updates.push("updatedAt = ?");
    values.push(nowIso(), req.shop.id);
    db.prepare(`UPDATE shops SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  }
  const updated = db.prepare("SELECT * FROM shops WHERE id = ?").get(req.shop.id);
  res.json({ ok: true, shop: { ...updated, includeVat: Boolean(updated.includeVat) } });
});

// ─── DASHBOARD RESUMEN ──────────────────────────────────────────────────────
app.get("/api/dashboard", requireAuth, (req, res) => {
  const ctx = loadShopContext(req.shop.id);
  const rawRecipes = db.prepare("SELECT * FROM recipes WHERE shopId = ? ORDER BY updatedAt DESC").all(req.shop.id);
  const recipes = rawRecipes.map((r) => hydrateRecipe(r, ctx, 1));
  const overhead = computeFixedOverhead(ctx.expenses, ctx.shop);
  const quotes = db.prepare("SELECT * FROM quotes WHERE shopId = ? ORDER BY createdAt DESC LIMIT 5").all(req.shop.id);

  const avgMargin = recipes.length > 0
    ? +(recipes.reduce((acc, r) => acc + r.costing.pricing.realMarginPct, 0) / recipes.length).toFixed(1)
    : 0;

  const lowStockCount = ctx.ingredients.filter((i) => Number(i.stockQty) <= 0).length;

  res.json({
    shop: ctx.shop,
    kpis: {
      recipesCount: recipes.length,
      ingredientsCount: ctx.ingredients.length,
      equipmentCount: ctx.equipment.length,
      monthlyFixedTotal: overhead.totalMonthlyFixed,
      fixedRatePerHour: overhead.fixedRatePerHour,
      avgMarginPct: avgMargin,
      lowStockCount,
    },
    topRecipes: recipes.slice(0, 6),
    recentQuotes: quotes,
  });
});

// ─── INSUMOS Y EMPAQUES ─────────────────────────────────────────────────────
app.get("/api/ingredients", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM ingredients WHERE shopId = ? ORDER BY category ASC, name ASC").all(req.shop.id);
  res.json({ ingredients: rows.map(computeIngredientMetrics) });
});

app.post("/api/ingredients", requireAuth, (req, res) => {
  const body = z.object({
    name: z.string().min(1),
    category: z.string().default("secos"),
    purchaseQty: z.coerce.number().positive(),
    purchaseUnit: z.string().default("g"),
    purchasePrice: z.coerce.number().min(0),
    wastePct: z.coerce.number().min(0).max(80).optional().default(0),
    stockQty: z.coerce.number().min(0).optional().default(0),
    supplier: z.string().optional().default(""),
  }).parse(req.body);

  const { baseUnit } = normalizeToBase(body.purchaseQty, body.purchaseUnit);
  const id = cuid();
  const now = nowIso();

  db.prepare(`
    INSERT INTO ingredients (id, shopId, name, category, purchaseQty, purchaseUnit, baseUnit, purchasePrice, wastePct, stockQty, supplier, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.shop.id, body.name.trim(), body.category, body.purchaseQty, body.purchaseUnit, baseUnit, body.purchasePrice, body.wastePct, body.stockQty, body.supplier.trim(), now, now);

  const created = db.prepare("SELECT * FROM ingredients WHERE id = ?").get(id);
  res.json({ ok: true, ingredient: computeIngredientMetrics(created) });
});

app.patch("/api/ingredients/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM ingredients WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  const nextPurchaseUnit = req.body.purchaseUnit ?? existing.purchaseUnit;
  const nextPurchaseQty = req.body.purchaseQty !== undefined ? Number(req.body.purchaseQty) : existing.purchaseQty;
  const { baseUnit } = normalizeToBase(nextPurchaseQty, nextPurchaseUnit);

  db.prepare(`
    UPDATE ingredients
    SET name = ?, category = ?, purchaseQty = ?, purchaseUnit = ?, baseUnit = ?, purchasePrice = ?, wastePct = ?, stockQty = ?, supplier = ?, updatedAt = ?
    WHERE id = ? AND shopId = ?
  `).run(
    req.body.name !== undefined ? String(req.body.name).trim() : existing.name,
    req.body.category ?? existing.category,
    nextPurchaseQty,
    nextPurchaseUnit,
    baseUnit,
    req.body.purchasePrice !== undefined ? Number(req.body.purchasePrice) : existing.purchasePrice,
    req.body.wastePct !== undefined ? Number(req.body.wastePct) : existing.wastePct,
    req.body.stockQty !== undefined ? Number(req.body.stockQty) : existing.stockQty,
    req.body.supplier !== undefined ? String(req.body.supplier).trim() : existing.supplier,
    nowIso(),
    existing.id,
    req.shop.id
  );

  const updated = db.prepare("SELECT * FROM ingredients WHERE id = ?").get(existing.id);
  syncCatalogIfConnected(req.shop.id);
  res.json({ ok: true, ingredient: computeIngredientMetrics(updated) });
});

app.delete("/api/ingredients/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM ingredients WHERE id = ? AND shopId = ?").run(req.params.id, req.shop.id);
  res.json({ ok: true });
});

// ─── MAQUINARIA Y ENERGÍA ───────────────────────────────────────────────────
app.get("/api/equipment", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM equipment WHERE shopId = ? ORDER BY name ASC").all(req.shop.id);
  res.json({ equipment: rows.map((eq) => computeEquipmentMetrics(eq, req.shop)) });
});

app.post("/api/equipment", requireAuth, (req, res) => {
  const body = z.object({
    name: z.string().min(1),
    energyType: z.enum(["electricidad", "gas", "manual"]).default("electricidad"),
    powerKw: z.coerce.number().min(0).optional().default(0),
    gasGramsPerHour: z.coerce.number().min(0).optional().default(0),
    purchasePrice: z.coerce.number().min(0).optional().default(0),
    usefulLifeHours: z.coerce.number().min(1).optional().default(3000),
    extraCostPerHour: z.coerce.number().min(0).optional().default(0),
  }).parse(req.body);

  const id = cuid();
  const now = nowIso();
  db.prepare(`
    INSERT INTO equipment (id, shopId, name, energyType, powerKw, gasGramsPerHour, purchasePrice, usefulLifeHours, extraCostPerHour, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.shop.id, body.name.trim(), body.energyType, body.powerKw, body.gasGramsPerHour, body.purchasePrice, body.usefulLifeHours, body.extraCostPerHour, now, now);

  const created = db.prepare("SELECT * FROM equipment WHERE id = ?").get(id);
  res.json({ ok: true, equipment: computeEquipmentMetrics(created, req.shop) });
});

app.patch("/api/equipment/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM equipment WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  db.prepare(`
    UPDATE equipment
    SET name = ?, energyType = ?, powerKw = ?, gasGramsPerHour = ?, purchasePrice = ?, usefulLifeHours = ?, extraCostPerHour = ?, updatedAt = ?
    WHERE id = ? AND shopId = ?
  `).run(
    req.body.name !== undefined ? String(req.body.name).trim() : existing.name,
    req.body.energyType ?? existing.energyType,
    req.body.powerKw !== undefined ? Number(req.body.powerKw) : existing.powerKw,
    req.body.gasGramsPerHour !== undefined ? Number(req.body.gasGramsPerHour) : existing.gasGramsPerHour,
    req.body.purchasePrice !== undefined ? Number(req.body.purchasePrice) : existing.purchasePrice,
    req.body.usefulLifeHours !== undefined ? Number(req.body.usefulLifeHours) : existing.usefulLifeHours,
    req.body.extraCostPerHour !== undefined ? Number(req.body.extraCostPerHour) : existing.extraCostPerHour,
    nowIso(),
    existing.id,
    req.shop.id
  );

  const updated = db.prepare("SELECT * FROM equipment WHERE id = ?").get(existing.id);
  res.json({ ok: true, equipment: computeEquipmentMetrics(updated, req.shop) });
});

app.delete("/api/equipment/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM equipment WHERE id = ? AND shopId = ?").run(req.params.id, req.shop.id);
  res.json({ ok: true });
});

// ─── GASTOS FIJOS Y SERVICIOS BÁSICOS ───────────────────────────────────────
app.get("/api/expenses", requireAuth, (req, res) => {
  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ? ORDER BY monto DESC").all(req.shop.id);
  const overhead = computeFixedOverhead(expenses, req.shop);
  res.json({
    expenses: expenses.map((e) => ({ ...e, activo: Boolean(e.activo) })),
    overhead,
  });
});

app.post("/api/expenses", requireAuth, (req, res) => {
  const body = z.object({
    nombre: z.string().min(1),
    categoria: z.string().default("servicios_basicos"),
    monto: z.coerce.number().min(0),
    activo: z.boolean().optional().default(true),
  }).parse(req.body);

  const id = cuid();
  const now = nowIso();
  db.prepare(`
    INSERT INTO monthly_expenses (id, shopId, nombre, categoria, monto, activo, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.shop.id, body.nombre.trim(), body.categoria, body.monto, body.activo ? 1 : 0, now, now);

  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ? ORDER BY monto DESC").all(req.shop.id);
  res.json({ ok: true, expenses: expenses.map((e) => ({ ...e, activo: Boolean(e.activo) })), overhead: computeFixedOverhead(expenses, req.shop) });
});

app.patch("/api/expenses/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM monthly_expenses WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  db.prepare(`
    UPDATE monthly_expenses
    SET nombre = ?, categoria = ?, monto = ?, activo = ?, updatedAt = ?
    WHERE id = ? AND shopId = ?
  `).run(
    req.body.nombre !== undefined ? String(req.body.nombre).trim() : existing.nombre,
    req.body.categoria ?? existing.categoria,
    req.body.monto !== undefined ? Number(req.body.monto) : existing.monto,
    req.body.activo !== undefined ? (req.body.activo ? 1 : 0) : existing.activo,
    nowIso(),
    existing.id,
    req.shop.id
  );

  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ? ORDER BY monto DESC").all(req.shop.id);
  res.json({ ok: true, expenses: expenses.map((e) => ({ ...e, activo: Boolean(e.activo) })), overhead: computeFixedOverhead(expenses, req.shop) });
});

app.delete("/api/expenses/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM monthly_expenses WHERE id = ? AND shopId = ?").run(req.params.id, req.shop.id);
  const expenses = db.prepare("SELECT * FROM monthly_expenses WHERE shopId = ? ORDER BY monto DESC").all(req.shop.id);
  res.json({ ok: true, expenses: expenses.map((e) => ({ ...e, activo: Boolean(e.activo) })), overhead: computeFixedOverhead(expenses, req.shop) });
});

// ─── RECETAS, ESCANDALLO Y ESCALADOR ────────────────────────────────────────
const recipePayloadSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional().default("Tortas y Pasteles"),
  description: z.string().optional().default(""),
  stepsText: z.string().optional().default(""),
  tipsText: z.string().optional().default(""),
  photoUrl: z.string().nullable().optional(),
  yieldQty: z.coerce.number().positive().default(1),
  yieldUnit: z.string().optional().default("porciones"),
  prepMinutes: z.coerce.number().min(0).default(45),
  bakeMinutes: z.coerce.number().min(0).default(30),
  customMarginPct: z.coerce.number().min(5).max(90).nullable().optional(),
  finalSalePrice: z.coerce.number().min(0).nullable().optional(),
  isPublicCatalog: z.boolean().optional().default(true),
  isPublicRecipe: z.boolean().optional().default(true),
  items: z.array(z.object({
    ingredientId: z.string().min(1),
    quantity: z.coerce.number().positive(),
    unit: z.string().default("g"),
    note: z.string().optional().default(""),
    isPackaging: z.boolean().optional().default(false),
  })).optional().default([]),
  equipmentUsages: z.array(z.object({
    equipmentId: z.string().min(1),
    minutesUsed: z.coerce.number().positive(),
  })).optional().default([]),
});

app.get("/api/recipes", requireAuth, (req, res) => {
  const ctx = loadShopContext(req.shop.id);
  const rows = db.prepare("SELECT * FROM recipes WHERE shopId = ? ORDER BY updatedAt DESC").all(req.shop.id);
  res.json({ recipes: rows.map((r) => hydrateRecipe(r, ctx, 1)) });
});

app.get("/api/recipes/:id", requireAuth, (req, res) => {
  const row = db.prepare("SELECT * FROM recipes WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!row) return res.status(404).json({ error: "NOT_FOUND" });
  const ctx = loadShopContext(req.shop.id);
  let factor = Number(req.query.scale) || 1;
  if (req.query.targetYield) {
    const target = Number(req.query.targetYield);
    if (target > 0 && row.yieldQty > 0) factor = target / row.yieldQty;
  }
  res.json({ recipe: hydrateRecipe(row, ctx, factor) });
});

app.post("/api/recipes", requireAuth, (req, res) => {
  const body = recipePayloadSchema.parse(req.body);
  const id = cuid();
  const now = nowIso();

  runInTransaction(() => {
    db.prepare(`
      INSERT INTO recipes (id, shopId, name, category, description, stepsText, tipsText, photoUrl, yieldQty, yieldUnit, prepMinutes, bakeMinutes, customMarginPct, finalSalePrice, isPublicCatalog, isPublicRecipe, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.shop.id,
      body.name.trim(),
      body.category,
      body.description,
      body.stepsText,
      body.tipsText,
      body.photoUrl || null,
      body.yieldQty,
      body.yieldUnit,
      body.prepMinutes,
      body.bakeMinutes,
      body.customMarginPct ?? null,
      body.finalSalePrice && body.finalSalePrice > 0 ? body.finalSalePrice : null,
      body.isPublicCatalog ? 1 : 0,
      body.isPublicRecipe ? 1 : 0,
      now,
      now
    );

    const stmtRI = db.prepare("INSERT INTO recipe_ingredients (id, recipeId, ingredientId, quantity, unit, note, isPackaging) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const it of body.items) {
      stmtRI.run(cuid(), id, it.ingredientId, it.quantity, it.unit, it.note || "", it.isPackaging ? 1 : 0);
    }

    const stmtRE = db.prepare("INSERT INTO recipe_equipment (id, recipeId, equipmentId, minutesUsed) VALUES (?, ?, ?, ?)");
    for (const eq of body.equipmentUsages) {
      stmtRE.run(cuid(), id, eq.equipmentId, eq.minutesUsed);
    }
  });

  syncCatalogIfConnected(req.shop.id);
  const ctx = loadShopContext(req.shop.id);
  const created = db.prepare("SELECT * FROM recipes WHERE id = ?").get(id);
  res.json({ ok: true, recipe: hydrateRecipe(created, ctx, 1) });
});

app.patch("/api/recipes/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM recipes WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  const body = recipePayloadSchema.parse({
    ...existing,
    isPublicCatalog: Boolean(existing.isPublicCatalog),
    isPublicRecipe: Boolean(existing.isPublicRecipe),
    ...req.body,
  });

  runInTransaction(() => {
    db.prepare(`
      UPDATE recipes
      SET name = ?, category = ?, description = ?, stepsText = ?, tipsText = ?, photoUrl = ?, yieldQty = ?, yieldUnit = ?, prepMinutes = ?, bakeMinutes = ?, customMarginPct = ?, finalSalePrice = ?, isPublicCatalog = ?, isPublicRecipe = ?, updatedAt = ?
      WHERE id = ? AND shopId = ?
    `).run(
      body.name.trim(),
      body.category,
      body.description,
      body.stepsText,
      body.tipsText,
      body.photoUrl !== undefined ? body.photoUrl : existing.photoUrl,
      body.yieldQty,
      body.yieldUnit,
      body.prepMinutes,
      body.bakeMinutes,
      body.customMarginPct ?? null,
      body.finalSalePrice && body.finalSalePrice > 0 ? body.finalSalePrice : null,
      body.isPublicCatalog ? 1 : 0,
      body.isPublicRecipe ? 1 : 0,
      nowIso(),
      existing.id,
      req.shop.id
    );

    if (req.body.items !== undefined) {
      db.prepare("DELETE FROM recipe_ingredients WHERE recipeId = ?").run(existing.id);
      const stmtRI = db.prepare("INSERT INTO recipe_ingredients (id, recipeId, ingredientId, quantity, unit, note, isPackaging) VALUES (?, ?, ?, ?, ?, ?, ?)");
      for (const it of body.items) {
        stmtRI.run(cuid(), existing.id, it.ingredientId, it.quantity, it.unit, it.note || "", it.isPackaging ? 1 : 0);
      }
    }

    if (req.body.equipmentUsages !== undefined) {
      db.prepare("DELETE FROM recipe_equipment WHERE recipeId = ?").run(existing.id);
      const stmtRE = db.prepare("INSERT INTO recipe_equipment (id, recipeId, equipmentId, minutesUsed) VALUES (?, ?, ?, ?)");
      for (const eq of body.equipmentUsages) {
        stmtRE.run(cuid(), existing.id, eq.equipmentId, eq.minutesUsed);
      }
    }
  });

  syncCatalogIfConnected(req.shop.id);
  const ctx = loadShopContext(req.shop.id);
  const updated = db.prepare("SELECT * FROM recipes WHERE id = ?").get(existing.id);
  res.json({ ok: true, recipe: hydrateRecipe(updated, ctx, 1) });
});

// Guardar una receta escalada como nueva variante (ej: de 15 porciones crear versión de 30 porciones)
app.post("/api/recipes/:id/duplicate", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM recipes WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  const factor = Math.max(Number(req.body?.scaleFactor) || 1, 0.1);
  const newYield = +(existing.yieldQty * factor).toFixed(1);
  const customName = req.body?.newName || `${existing.name} (${newYield} ${existing.yieldUnit})`;

  const items = db.prepare("SELECT * FROM recipe_ingredients WHERE recipeId = ?").all(existing.id);
  const equips = db.prepare("SELECT * FROM recipe_equipment WHERE recipeId = ?").all(existing.id);

  const newId = cuid();
  const now = nowIso();

  runInTransaction(() => {
    db.prepare(`
      INSERT INTO recipes (id, shopId, name, category, description, stepsText, tipsText, photoUrl, yieldQty, yieldUnit, prepMinutes, bakeMinutes, customMarginPct, finalSalePrice, isPublicCatalog, isPublicRecipe, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      req.shop.id,
      customName,
      existing.category,
      existing.description,
      existing.stepsText,
      existing.tipsText,
      existing.photoUrl,
      newYield,
      existing.yieldUnit,
      Math.round(existing.prepMinutes * (factor <= 1 ? 1 : 1 + (factor - 1) * 0.75)),
      existing.bakeMinutes,
      existing.customMarginPct,
      existing.finalSalePrice ? Math.round(existing.finalSalePrice * factor) : null,
      existing.isPublicCatalog,
      existing.isPublicRecipe,
      now,
      now
    );

    const stmtRI = db.prepare("INSERT INTO recipe_ingredients (id, recipeId, ingredientId, quantity, unit, note, isPackaging) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const it of items) {
      stmtRI.run(cuid(), newId, it.ingredientId, +(it.quantity * factor).toFixed(2), it.unit, it.note || "", it.isPackaging);
    }
    const stmtRE = db.prepare("INSERT INTO recipe_equipment (id, recipeId, equipmentId, minutesUsed) VALUES (?, ?, ?, ?)");
    for (const eq of equips) {
      stmtRE.run(cuid(), newId, eq.equipmentId, eq.minutesUsed);
    }
  });

  const ctx = loadShopContext(req.shop.id);
  const duplicated = db.prepare("SELECT * FROM recipes WHERE id = ?").get(newId);
  res.json({ ok: true, recipe: hydrateRecipe(duplicated, ctx, 1) });
});

app.delete("/api/recipes/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM recipes WHERE id = ? AND shopId = ?").run(req.params.id, req.shop.id);
  syncCatalogIfConnected(req.shop.id);
  res.json({ ok: true });
});

// ─── LISTA DE COMPRAS CONSOLIDADA ───────────────────────────────────────────
app.post("/api/shopping-list/calculate", requireAuth, (req, res) => {
  const selections = z.array(z.object({
    recipeId: z.string(),
    batches: z.coerce.number().min(0),
  })).parse(req.body?.selections || []);

  const ctx = loadShopContext(req.shop.id);
  const rawRecipes = db.prepare("SELECT * FROM recipes WHERE shopId = ?").all(req.shop.id);
  const recipesData = new Map();
  for (const r of rawRecipes) {
    const items = db.prepare("SELECT * FROM recipe_ingredients WHERE recipeId = ?").all(r.id);
    recipesData.set(r.id, { ...r, items });
  }

  let checks = {};
  try {
    checks = JSON.parse(ctx.shop.shoppingChecksJson || "{}");
  } catch {
    checks = {};
  }

  const summary = buildShoppingList({
    selections,
    recipesData,
    ingredientsMap: ctx.ingredientsMap,
  });

  res.json({
    ...summary,
    checks,
  });
});

app.patch("/api/shopping-list/checks", requireAuth, (req, res) => {
  const checks = req.body?.checks || {};
  db.prepare("UPDATE shops SET shoppingChecksJson = ?, updatedAt = ? WHERE id = ?")
    .run(JSON.stringify(checks), nowIso(), req.shop.id);
  res.json({ ok: true });
});

// ─── PRESUPUESTOS / COTIZACIONES A CLIENTES ─────────────────────────────────
app.get("/api/quotes", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM quotes WHERE shopId = ? ORDER BY createdAt DESC").all(req.shop.id);
  res.json({
    quotes: rows.map((q) => ({
      ...q,
      items: JSON.parse(q.itemsJson || "[]"),
    })),
  });
});

app.post("/api/quotes", requireAuth, (req, res) => {
  const body = z.object({
    clientName: z.string().min(1),
    clientPhone: z.string().optional().default(""),
    eventDate: z.string().optional().default(""),
    items: z.array(z.object({
      recipeId: z.string().optional(),
      name: z.string(),
      qty: z.coerce.number().positive(),
      unitLabel: z.string().optional().default("un"),
      unitCost: z.coerce.number().min(0).optional().default(0),
      unitPrice: z.coerce.number().min(0),
    })).min(1),
    extraDecor: z.coerce.number().min(0).optional().default(0),
    deliveryFee: z.coerce.number().min(0).optional().default(0),
    discount: z.coerce.number().min(0).optional().default(0),
    depositPct: z.coerce.number().min(0).max(100).optional().default(50),
    notes: z.string().optional().default(""),
  }).parse(req.body);

  const itemsTotalCost = body.items.reduce((acc, i) => acc + i.unitCost * i.qty, 0);
  const itemsTotalPrice = body.items.reduce((acc, i) => acc + i.unitPrice * i.qty, 0);
  const totalPrice = Math.max(0, Math.round(itemsTotalPrice + body.extraDecor + body.deliveryFee - body.discount));

  const id = cuid();
  const now = nowIso();
  db.prepare(`
    INSERT INTO quotes (id, shopId, clientName, clientPhone, eventDate, itemsJson, extraDecor, deliveryFee, discount, totalCost, totalPrice, depositPct, notes, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE', ?, ?)
  `).run(
    id, req.shop.id, body.clientName.trim(), body.clientPhone.trim(), body.eventDate,
    JSON.stringify(body.items), body.extraDecor, body.deliveryFee, body.discount,
    Math.round(itemsTotalCost), totalPrice, body.depositPct, body.notes, now, now
  );

  const created = db.prepare("SELECT * FROM quotes WHERE id = ?").get(id);
  res.json({ ok: true, quote: { ...created, items: body.items } });
});

app.patch("/api/quotes/:id", requireAuth, (req, res) => {
  const existing = db.prepare("SELECT * FROM quotes WHERE id = ? AND shopId = ?").get(req.params.id, req.shop.id);
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });

  const nextStatus = req.body.status || existing.status;
  db.prepare("UPDATE quotes SET status = ?, updatedAt = ? WHERE id = ?").run(nextStatus, nowIso(), existing.id);

  // Trigger oficial del ecosistema Enlace al entregar un pedido
  if (nextStatus === "ENTREGADO" && existing.status !== "ENTREGADO" && req.shop.enlaceTokenApp) {
    enqueueEvent({
      shopId: req.shop.id,
      action: "trabajo-completado",
      data: {
        servicio: `Pedido Pastelería (${existing.clientName})`,
        cliente_telefono: existing.clientPhone || "",
      },
    });
  }

  const updated = db.prepare("SELECT * FROM quotes WHERE id = ?").get(existing.id);
  res.json({ ok: true, quote: { ...updated, items: JSON.parse(updated.itemsJson || "[]") } });
});

app.delete("/api/quotes/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM quotes WHERE id = ? AND shopId = ?").run(req.params.id, req.shop.id);
  res.json({ ok: true });
});

// ─── CONEXIÓN RED SOCIAL ENLACE (ESTÁNDAR ECOSISTEMA v2.0) ──────────────────
app.get("/api/enlace/status", requireAuth, (req, res) => {
  const queueRow = db.prepare("SELECT COUNT(*) as cnt FROM enlace_outbox WHERE shopId = ? AND status IN ('PENDING', 'FAILED')").get(req.shop.id);
  const recentOutbox = db.prepare("SELECT id, endpoint, status, attempts, createdAt, lastError FROM enlace_outbox WHERE shopId = ? ORDER BY createdAt DESC LIMIT 8").all(req.shop.id);
  res.json({
    connected: Boolean(req.shop.enlaceTokenApp),
    enlaceProfileId: req.shop.enlaceProfileId || null,
    disponible: Boolean(req.shop.enlaceDisponible),
    msg: req.shop.enlaceMsg || "Recién horneado disponible hoy",
    lastSyncAt: req.shop.enlaceLastSyncAt || null,
    queue: queueRow?.cnt || 0,
    recentOutbox,
  });
});

app.post(
  "/api/enlace/link",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = z.object({
      telefono: z.string().min(3),
      code: z.string().length(6),
    }).parse(req.body);

    const result = await linkShop({
      shopId: req.shop.id,
      identificador: body.telefono.trim(),
      code: body.code.trim(),
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    processOutboxOnce().catch(() => {});
    res.json(result);
  })
);

app.post("/api/enlace/unlink", requireAuth, (req, res) => {
  res.json(unlinkShop({ shopId: req.shop.id }));
});

app.post("/api/enlace/toggle", requireAuth, (req, res) => {
  const disponible = Boolean(req.body?.disponible);
  const msg = String(req.body?.msg || req.shop.enlaceMsg || "Recién horneado disponible hoy");
  db.prepare("UPDATE shops SET enlaceDisponible = ?, enlaceMsg = ?, updatedAt = ? WHERE id = ?")
    .run(disponible ? 1 : 0, msg, nowIso(), req.shop.id);

  if (req.shop.enlaceTokenApp) {
    enqueueEvent({
      shopId: req.shop.id,
      action: "disponibilidad",
      data: { disponible, msg },
    });
    processOutboxOnce().catch(() => {});
  }
  res.json({ ok: true, disponible, msg });
});

app.post("/api/enlace/publish-photo", requireAuth, (req, res) => {
  const body = z.object({
    photos: z.array(z.string()).min(1),
    title: z.string().nullable().optional(),
    description: z.string().optional().default(""),
    price: z.coerce.number().nullable().optional(),
    onlyGallery: z.boolean().optional().default(false),
  }).parse(req.body);

  enqueueEvent({
    shopId: req.shop.id,
    action: "publicar-foto",
    data: {
      fotos: body.photos,
      titulo: body.title || req.shop.name,
      descripcion: body.description,
      precio: body.price || undefined,
      solo_galeria: body.onlyGallery,
      categoria: "pasteleria_panaderia",
    },
  });
  processOutboxOnce().catch(() => {});
  res.json({ ok: true });
});

// Publicar directamente una receta (foto + ingredientes + preparación + venta) en Red Social Enlace
app.post("/api/enlace/publish-recipe", requireAuth, (req, res) => {
  const body = z.object({
    recipeId: z.string().min(1),
    includeSteps: z.boolean().optional().default(true),
    includePrice: z.boolean().optional().default(true),
    customComment: z.string().optional().default(""),
  }).parse(req.body);

  const row = db.prepare("SELECT * FROM recipes WHERE id = ? AND shopId = ?").get(body.recipeId, req.shop.id);
  if (!row) return res.status(404).json({ error: "RECIPE_NOT_FOUND" });

  const ctx = loadShopContext(req.shop.id);
  const rec = hydrateRecipe(row, ctx, 1);

  const ingLines = rec.costing.items
    .filter((i) => !i.isPackaging)
    .map((i) => `• ${i.scaledQuantity} ${i.unit} de ${i.ingredientName}`)
    .join("\n");

  const parts = [];
  if (body.customComment) parts.push(body.customComment.trim());
  parts.push(`🧁 RECETA: ${rec.name} (${rec.yieldQty} ${rec.yieldUnit})`);
  if (ingLines) parts.push(`🥣 Ingredientes:\n${ingLines}`);
  if (body.includeSteps && rec.stepsText) {
    parts.push(`👩‍🍳 Preparación:\n${rec.stepsText}`);
  }
  if (body.includePrice) {
    parts.push(`💛 ¿La quieres lista y recién horneada? Encárgala por $${rec.costing.pricing.activeSalePrice.toLocaleString("es-CL")}`);
  }

  enqueueEvent({
    shopId: req.shop.id,
    action: "publicar-foto",
    data: {
      fotos: rec.photoUrl ? [rec.photoUrl] : [],
      titulo: `${rec.name} · ${req.shop.name}`,
      descripcion: parts.join("\n\n").slice(0, 1800),
      precio: body.includePrice ? rec.costing.pricing.activeSalePrice : undefined,
      categoria: "receta_pasteleria",
    },
  });
  processOutboxOnce().catch(() => {});
  res.json({ ok: true });
});

app.post("/api/enlace/publish-offer", requireAuth, (req, res) => {
  const body = z.object({
    titulo: z.string().min(2),
    precio_oferta: z.coerce.number().positive(),
    precio_normal: z.coerce.number().positive(),
  }).parse(req.body);

  enqueueEvent({
    shopId: req.shop.id,
    action: "publicar-oferta",
    data: body,
  });
  processOutboxOnce().catch(() => {});
  res.json({ ok: true });
});

app.post("/api/enlace/sync-catalog", requireAuth, (req, res) => {
  syncCatalogIfConnected(req.shop.id);
  processOutboxOnce().catch(() => {});
  res.json({ ok: true });
});

// ─── RUTAS PÚBLICAS (CATÁLOGO /b/:slug Y RECETA COMPARTIBLE /r/:slug/:id) ───
// ¡NUNCA exponen costos internos, proveedores ni márgenes de ganancia!
app.get("/api/public/shop/:slug", (req, res) => {
  const shop = db.prepare("SELECT id, name, slug, phone, instagram, city, logoUrl, businessType, enlaceDisponible, enlaceMsg FROM shops WHERE slug = ?").get(req.params.slug);
  if (!shop) return res.status(404).json({ error: "SHOP_NOT_FOUND" });

  const ctx = loadShopContext(shop.id);
  const rows = db.prepare("SELECT * FROM recipes WHERE shopId = ? AND isPublicCatalog = 1 ORDER BY updatedAt DESC").all(shop.id);

  const catalog = rows.map((r) => {
    const full = hydrateRecipe(r, ctx, 1);
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      description: r.description,
      photoUrl: r.photoUrl,
      yieldQty: r.yieldQty,
      yieldUnit: r.yieldUnit,
      salePrice: full.costing.pricing.activeSalePrice,
      unitPrice: full.costing.pricing.activeUnitPrice,
      isPublicRecipe: Boolean(r.isPublicRecipe),
    };
  });

  res.json({ shop, catalog });
});

app.get("/api/public/recipe/:slug/:recipeId", (req, res) => {
  const shop = db.prepare("SELECT id, name, slug, phone, instagram, city, logoUrl FROM shops WHERE slug = ?").get(req.params.slug);
  if (!shop) return res.status(404).json({ error: "SHOP_NOT_FOUND" });

  const row = db.prepare("SELECT * FROM recipes WHERE id = ? AND shopId = ? AND isPublicRecipe = 1").get(req.params.recipeId, shop.id);
  if (!row) return res.status(404).json({ error: "RECIPE_NOT_PUBLIC" });

  const ctx = loadShopContext(shop.id);
  const full = hydrateRecipe(row, ctx, 1);

  res.json({
    shop,
    recipe: {
      id: row.id,
      name: row.name,
      category: row.category,
      description: row.description,
      stepsText: row.stepsText,
      tipsText: row.tipsText,
      photoUrl: row.photoUrl,
      yieldQty: row.yieldQty,
      yieldUnit: row.yieldUnit,
      prepMinutes: row.prepMinutes,
      bakeMinutes: row.bakeMinutes,
      salePrice: full.costing.pricing.activeSalePrice,
      ingredients: full.costing.items
        .filter((it) => !it.isPackaging)
        .map((it) => ({
          name: it.ingredientName,
          quantity: it.quantity,
          unit: it.unit,
          note: it.note,
        })),
    },
  });
});

// Manejador global de errores
app.use((err, _req, res, _next) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: "VALIDATION_ERROR", issues: err.issues });
    return;
  }
  console.error("[API Error]", err);
  res.status(500).json({ error: "SERVER_ERROR", message: err?.message || "Error interno" });
});

const PORT = Number(process.env.PORT) || 5194;

ensureDemoAccount()
  .then(() => {
    setInterval(() => {
      processOutboxOnce().catch((e) => console.error("[Outbox]", e.message));
    }, 30000);

    app.listen(PORT, () => {
      console.log(`🧁 Enlace Pastelería & Panadería Pro API escuchando en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Error iniciando API:", err);
    process.exit(1);
  });
