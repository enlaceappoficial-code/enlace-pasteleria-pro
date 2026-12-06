const bcrypt = require("bcryptjs");
const { db, cuid, nowIso, runInTransaction } = require("./db");

/**
 * Genera una imagen SVG en data URI cálida y apetitosa por defecto para las recetas semilla,
 * para que las tarjetas de Instagram y catálogo público se vean hermosas desde el minuto 1.
 */
function makeIllustrationDataUrl(title, subtitle, emoji, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <circle cx="680" cy="120" r="180" fill="rgba(255,255,255,0.12)"/>
    <circle cx="110" cy="500" r="210" fill="rgba(255,255,255,0.10)"/>
    <text x="400" y="255" font-size="135" text-anchor="middle">${emoji}</text>
    <text x="400" y="375" font-family="system-ui, sans-serif" font-size="40" font-weight="800" fill="#ffffff" text-anchor="middle">${title}</text>
    <text x="400" y="425" font-family="system-ui, sans-serif" font-size="22" font-weight="600" fill="rgba(255,255,255,0.88)" text-anchor="middle">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Carga insumos, equipos, gastos básicos y 3 recetas chilenas reales en cualquier tienda nueva.
 */
function seedStarterDataForShop(shopId) {
  const now = nowIso();

  const starterIngredients = [
    { key: "harina", name: "Harina sin polvos (Saco / Paquete)", category: "secos", purchaseQty: 1, purchaseUnit: "kg", baseUnit: "g", purchasePrice: 1250, wastePct: 2, stockQty: 2000, supplier: "Distribuidora / Súper" },
    { key: "azucar", name: "Azúcar granulada", category: "secos", purchaseQty: 1, purchaseUnit: "kg", baseUnit: "g", purchasePrice: 1350, wastePct: 1, stockQty: 1500, supplier: "Supermercado" },
    { key: "azucar_flor", name: "Azúcar flor", category: "secos", purchaseQty: 500, purchaseUnit: "g", baseUnit: "g", purchasePrice: 1190, wastePct: 2, stockQty: 500, supplier: "Repostero" },
    { key: "polvos", name: "Polvos de hornear", category: "secos", purchaseQty: 100, purchaseUnit: "g", baseUnit: "g", purchasePrice: 990, wastePct: 0, stockQty: 80, supplier: "Supermercado" },
    { key: "levadura", name: "Levadura seca instantánea", category: "panaderia", purchaseQty: 100, purchaseUnit: "g", baseUnit: "g", purchasePrice: 1490, wastePct: 0, stockQty: 60, supplier: "Distribuidora Panadera" },
    { key: "sal", name: "Sal fina", category: "panaderia", purchaseQty: 1, purchaseUnit: "kg", baseUnit: "g", purchasePrice: 650, wastePct: 0, stockQty: 900, supplier: "Supermercado" },
    { key: "huevos", name: "Huevos primera (Bandeja 30)", category: "lacteos_huevos", purchaseQty: 30, purchaseUnit: "un", baseUnit: "un", purchasePrice: 6900, wastePct: 0, stockQty: 12, supplier: "Avícola local" },
    { key: "mantequilla", name: "Mantequilla sin sal", category: "lacteos_huevos", purchaseQty: 250, purchaseUnit: "g", baseUnit: "g", purchasePrice: 2690, wastePct: 2, stockQty: 250, supplier: "Supermercado" },
    { key: "manteca", name: "Manteca vegetal panadera", category: "panaderia", purchaseQty: 1, purchaseUnit: "kg", baseUnit: "g", purchasePrice: 3200, wastePct: 1, stockQty: 500, supplier: "Distribuidora Panadera" },
    { key: "crema", name: "Crema para batir (35% MG)", category: "lacteos_huevos", purchaseQty: 1, purchaseUnit: "l", baseUnit: "ml", purchasePrice: 4490, wastePct: 3, stockQty: 1000, supplier: "Distribuidora Repostera" },
    { key: "manjar", name: "Manjar repostero", category: "frutas_rellenos", purchaseQty: 1, purchaseUnit: "kg", baseUnit: "g", purchasePrice: 3990, wastePct: 3, stockQty: 1000, supplier: "Distribuidora Repostera" },
    { key: "leche_cond", name: "Leche condensada (Tarro 395g)", category: "lacteos_huevos", purchaseQty: 395, purchaseUnit: "g", baseUnit: "g", purchasePrice: 1890, wastePct: 2, stockQty: 395, supplier: "Supermercado" },
    { key: "leche_evap", name: "Leche evaporada (Tarro 400ml)", category: "lacteos_huevos", purchaseQty: 400, purchaseUnit: "ml", baseUnit: "ml", purchasePrice: 1790, wastePct: 1, stockQty: 400, supplier: "Supermercado" },
    { key: "limon", name: "Jugo de limón natural", category: "frutas_rellenos", purchaseQty: 1000, purchaseUnit: "ml", baseUnit: "ml", purchasePrice: 2400, wastePct: 5, stockQty: 250, supplier: "Feria libre" },
    { key: "vainilla", name: "Esencia de vainilla", category: "otros", purchaseQty: 250, purchaseUnit: "ml", baseUnit: "ml", purchasePrice: 2290, wastePct: 0, stockQty: 200, supplier: "Repostero" },
    { key: "caja_torta", name: "Caja pastelera alta con ventana", category: "empaque", purchaseQty: 10, purchaseUnit: "un", baseUnit: "un", purchasePrice: 11900, wastePct: 0, stockQty: 4, supplier: "Envases & Cajas" },
    { key: "disco_dorado", name: "Bandeja / Disco dorado rígido 26cm", category: "empaque", purchaseQty: 10, purchaseUnit: "un", baseUnit: "un", purchasePrice: 6500, wastePct: 0, stockQty: 5, supplier: "Envases & Cajas" },
    { key: "bolsa_kraft", name: "Bolsa papel Kraft panadería + etiqueta", category: "empaque", purchaseQty: 50, purchaseUnit: "un", baseUnit: "un", purchasePrice: 6900, wastePct: 0, stockQty: 30, supplier: "Envases & Cajas" },
  ];

  const ingIds = {};
  const stmtIng = db.prepare(`
    INSERT INTO ingredients (id, shopId, name, category, purchaseQty, purchaseUnit, baseUnit, purchasePrice, wastePct, stockQty, supplier, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ing of starterIngredients) {
    const id = cuid();
    ingIds[ing.key] = id;
    stmtIng.run(id, shopId, ing.name, ing.category, ing.purchaseQty, ing.purchaseUnit, ing.baseUnit, ing.purchasePrice, ing.wastePct, ing.stockQty, ing.supplier, now, now);
  }

  const starterEquipment = [
    { key: "horno_elec", name: "Horno Eléctrico Convector", energyType: "electricidad", powerKw: 2.2, gasGramsPerHour: 0, purchasePrice: 240000, usefulLifeHours: 3500, extraCostPerHour: 50 },
    { key: "horno_gas", name: "Horno Semi-Industrial a Gas", energyType: "gas", powerKw: 0, gasGramsPerHour: 280, purchasePrice: 320000, usefulLifeHours: 4500, extraCostPerHour: 60 },
    { key: "batidora", name: "Batidora Planetaria / Pedestal", energyType: "electricidad", powerKw: 0.6, gasGramsPerHour: 0, purchasePrice: 169000, usefulLifeHours: 2500, extraCostPerHour: 30 },
    { key: "amasadora", name: "Amasadora / Sobadora", energyType: "electricidad", powerKw: 0.9, gasGramsPerHour: 0, purchasePrice: 290000, usefulLifeHours: 4000, extraCostPerHour: 40 },
    { key: "refri", name: "Refrigerador / Frío Repostería", energyType: "electricidad", powerKw: 0.18, gasGramsPerHour: 0, purchasePrice: 350000, usefulLifeHours: 12000, extraCostPerHour: 0 },
  ];

  const eqIds = {};
  const stmtEq = db.prepare(`
    INSERT INTO equipment (id, shopId, name, energyType, powerKw, gasGramsPerHour, purchasePrice, usefulLifeHours, extraCostPerHour, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const eq of starterEquipment) {
    const id = cuid();
    eqIds[eq.key] = id;
    stmtEq.run(id, shopId, eq.name, eq.energyType, eq.powerKw, eq.gasGramsPerHour, eq.purchasePrice, eq.usefulLifeHours, eq.extraCostPerHour, now, now);
  }

  const starterExpenses = [
    { nombre: "Luz base del hogar/taller (proporción negocio)", categoria: "luz", monto: 22000 },
    { nombre: "Agua potable y limpieza", categoria: "agua", monto: 12000 },
    { nombre: "Gas básico cocina / agua caliente", categoria: "gas", monto: 15000 },
    { nombre: "Internet y Plan Celular / WhatsApp Ventas", categoria: "internet", monto: 14990 },
    { nombre: "Detergentes, cloro, esponjas y sanitización", categoria: "otros", monto: 10000 },
  ];
  const stmtExp = db.prepare(`
    INSERT INTO monthly_expenses (id, shopId, nombre, categoria, monto, activo, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const ex of starterExpenses) {
    stmtExp.run(cuid(), shopId, ex.nombre, ex.categoria, ex.monto, now, now);
  }

  const starterRecipes = [
    {
      name: "Torta Tres Leches Casera con Manjar",
      category: "Tortas y Pasteles",
      description: "Bizcocho esponjoso de vainilla remojado en mezcla clásica de tres leches, relleno con manjar artesanal y cubierto con merengue o crema chantilly.",
      stepsText: "1. Batir 6 huevos con el azúcar durante 8-10 minutos a velocidad alta hasta punto letra.\n2. Incorporar la harina tamizada y esencia de vainilla con movimientos envolventes suaves.\n3. Hornear a 175°C por 35 minutos en molde de 22 cm.\n4. Mezclar leche condensada, leche evaporada y crema; pinchar el bizcocho tibio y bañar por capas intercalando manjar.\n5. Refrigerar mínimo 6 horas y decorar con crema batida firme.",
      tipsText: "Dejar reposar toda la noche en frío intensifica la humedad y firmeza de los cortes.",
      photoUrl: makeIllustrationDataUrl("Torta Tres Leches", "Receta Artesanal · 15 Porciones", "🎂", "#D97706", "#92400E"),
      yieldQty: 15,
      yieldUnit: "porciones",
      prepMinutes: 65,
      bakeMinutes: 35,
      customMarginPct: 52,
      finalSalePrice: null,
      items: [
        { ing: "huevos", qty: 6, unit: "un", note: "A temperatura ambiente" },
        { ing: "azucar", qty: 200, unit: "g", note: "Para bizcocho" },
        { ing: "harina", qty: 200, unit: "g", note: "Tamizada 2 veces" },
        { ing: "vainilla", qty: 10, unit: "ml", note: "" },
        { ing: "leche_cond", qty: 395, unit: "g", note: "1 tarro completo" },
        { ing: "leche_evap", qty: 400, unit: "ml", note: "1 tarro completo" },
        { ing: "crema", qty: 500, unit: "ml", note: "Mitad remojo, mitad decoración" },
        { ing: "manjar", qty: 400, unit: "g", note: "Capa central generosa" },
        { ing: "disco_dorado", qty: 1, unit: "un", isPackaging: 1, note: "Base presentación" },
        { ing: "caja_torta", qty: 1, unit: "un", isPackaging: 1, note: "Caja alta transporte" },
      ],
      equipment: [
        { eq: "batidora", mins: 20 },
        { eq: "horno_elec", mins: 35 },
        { eq: "refri", mins: 360 },
      ],
    },
    {
      name: "Pie de Limón Clásico con Merengue Italiano",
      category: "Tartas y Pies",
      description: "Masa sablée crocante de mantequilla rellena con crema ácida de limón natural y coronada con merengue italiano flameado.",
      stepsText: "1. Arenar la harina, azúcar flor y mantequilla fría hasta formar migas; unir con 1 yema y hornear base 15 min a 180°C.\n2. Mezclar la leche condensada con el jugo de limón recién exprimido y 3 yemas; verter sobre la masa precocida y hornear 10 min.\n3. Preparar almíbar a 118°C y verter en hilo sobre las 4 claras batidas hasta enfriar y lograr picos brillantes.\n4. Decorar con manga rizada y dorar suavemente.",
      tipsText: "Usar limones sutiles o amarillos jugosos recién exprimidos marca toda la diferencia en aroma.",
      photoUrl: makeIllustrationDataUrl("Pie de Limón", "Masa Mantequilla & Merengue Italiano", "🍋", "#EAB308", "#CA8A04"),
      yieldQty: 10,
      yieldUnit: "porciones",
      prepMinutes: 50,
      bakeMinutes: 25,
      customMarginPct: 50,
      finalSalePrice: null,
      items: [
        { ing: "harina", qty: 250, unit: "g", note: "Masa base" },
        { ing: "mantequilla", qty: 125, unit: "g", note: "Fría en cubos" },
        { ing: "azucar_flor", qty: 80, unit: "g", note: "Para la masa" },
        { ing: "huevos", qty: 4, unit: "un", note: "Separar claras y yemas" },
        { ing: "leche_cond", qty: 790, unit: "g", note: "2 tarros para relleno alto" },
        { ing: "limon", qty: 200, unit: "ml", note: "Recién exprimido" },
        { ing: "azucar", qty: 240, unit: "g", note: "Almíbar merengue" },
        { ing: "disco_dorado", qty: 1, unit: "un", isPackaging: 1, note: "" },
        { ing: "caja_torta", qty: 1, unit: "un", isPackaging: 1, note: "" },
      ],
      equipment: [
        { eq: "batidora", mins: 18 },
        { eq: "horno_elec", mins: 25 },
      ],
    },
    {
      name: "Pan Amasado / Hallullas Caseras (Tanda 24 un)",
      category: "Panadería Tradicional",
      description: "Pan amasado tradicional chileno dorado y suavecito, ideal para venta diaria caliente por docena o media docena.",
      stepsText: "1. Activar la levadura con agua tibia y una pizca de azúcar por 8 minutos.\n2. Mezclar la harina con la sal, incorporar la manteca derretida tibia y la levadura activada.\n3. Amasar durante 12 minutos hasta obtener una masa lisa y elástica.\n4. Dividir en bollos de 95 g, ovillar, aplanar ligeramente, pinchar con tenedor y leudar 35 minutos tapados.\n5. Hornear a 200°C por 18-20 minutos hasta dorar parejo.",
      tipsText: "Pincelar con dora (huevo batido con leche) antes de entrar al horno para brillo de panadería.",
      photoUrl: makeIllustrationDataUrl("Pan Amasado Casero", "Recién Salido del Horno · 24 Unidades", "🥐", "#B45309", "#78350F"),
      yieldQty: 24,
      yieldUnit: "unidades",
      prepMinutes: 40,
      bakeMinutes: 20,
      customMarginPct: 48,
      finalSalePrice: null,
      items: [
        { ing: "harina", qty: 1500, unit: "g", note: "Harina panadera" },
        { ing: "manteca", qty: 180, unit: "g", note: "Tibia blanda" },
        { ing: "levadura", qty: 20, unit: "g", note: "Seca instantánea" },
        { ing: "sal", qty: 30, unit: "g", note: "Disuelta en agua tibia" },
        { ing: "azucar", qty: 15, unit: "g", note: "Para activar levadura" },
        { ing: "huevos", qty: 1, unit: "un", note: "Para dora brillante" },
        { ing: "bolsa_kraft", qty: 4, unit: "un", isPackaging: 1, note: "4 bolsas de media docena" },
      ],
      equipment: [
        { eq: "amasadora", mins: 12 },
        { eq: "horno_gas", mins: 20 },
      ],
    },
  ];

  const stmtRec = db.prepare(`
    INSERT INTO recipes (id, shopId, name, category, description, stepsText, tipsText, photoUrl, yieldQty, yieldUnit, prepMinutes, bakeMinutes, customMarginPct, finalSalePrice, isPublicCatalog, isPublicRecipe, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);
  const stmtRI = db.prepare(`
    INSERT INTO recipe_ingredients (id, recipeId, ingredientId, quantity, unit, note, isPackaging)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const stmtRE = db.prepare(`
    INSERT INTO recipe_equipment (id, recipeId, equipmentId, minutesUsed)
    VALUES (?, ?, ?, ?)
  `);

  for (const r of starterRecipes) {
    const recId = cuid();
    stmtRec.run(recId, shopId, r.name, r.category, r.description, r.stepsText, r.tipsText, r.photoUrl, r.yieldQty, r.yieldUnit, r.prepMinutes, r.bakeMinutes, r.customMarginPct, r.finalSalePrice, now, now);
    for (const it of r.items) {
      stmtRI.run(cuid(), recId, ingIds[it.ing], it.qty, it.unit, it.note || "", it.isPackaging ? 1 : 0);
    }
    for (const eq of r.equipment) {
      stmtRE.run(cuid(), recId, eqIds[eq.eq], eq.mins);
    }
  }
}

async function ensureDemoAccount() {
  const existing = db.prepare("SELECT id FROM admin_users WHERE email = ?").get("admin@enlace.cl");
  if (existing) return;

  const passwordHash = await bcrypt.hash("admin123", 10);
  const now = nowIso();
  const shopId = cuid();

  runInTransaction(() => {
    db.prepare(`
      INSERT INTO shops (id, appId, businessType, planId, name, slug, phone, instagram, city, electricityKwhCost, gasKgCost, hourlyLaborRate, monthlyWorkHours, defaultMarginPct, wholesaleMarginPct, premiumMarginPct, createdAt, updatedAt)
      VALUES (?, 'PASTELERIA', 'pasteleria_panaderia', 'PRO', ?, ?, ?, ?, ?, 240, 1850, 4500, 120, 50, 32, 65, ?, ?)
    `).run(shopId, "Dulce Hogar Pastelería & Pan", "dulce-hogar", "+56987654321", "@dulcehogar.reposteria", "La Serena, Chile", now, now);

    db.prepare(`
      INSERT INTO admin_users (id, shopId, fullName, email, passwordHash, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(cuid(), shopId, "Maestra Pastelera", "admin@enlace.cl", passwordHash, now, now);

    seedStarterDataForShop(shopId);
  });

  console.log("[Seed] Cuenta demo creada: admin@enlace.cl / admin123 (Tienda: /b/dulce-hogar)");
}

if (require.main === module) {
  ensureDemoAccount().then(() => {
    console.log("[Seed] Listo.");
    process.exit(0);
  });
}

module.exports = { seedStarterDataForShop, ensureDemoAccount };
