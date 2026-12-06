/**
 * Motor Matemático de Escandallo, Costeo Operativo, Sugerencia de Precios
 * y Consolidación de Lista de Compras para Panadería y Pastelería.
 */

const UNIT_TO_BASE = {
  g: { base: "g", factor: 1 },
  gr: { base: "g", factor: 1 },
  kg: { base: "g", factor: 1000 },
  ml: { base: "ml", factor: 1 },
  cc: { base: "ml", factor: 1 },
  l: { base: "ml", factor: 1000 },
  lt: { base: "ml", factor: 1000 },
  un: { base: "un", factor: 1 },
  unidad: { base: "un", factor: 1 },
  docena: { base: "un", factor: 12 },
  bandeja30: { base: "un", factor: 30 },
};

function normalizeToBase(qty, unit) {
  const key = String(unit || "g").trim().toLowerCase();
  const map = UNIT_TO_BASE[key];
  if (!map) return { baseQty: Number(qty) || 0, baseUnit: key };
  return { baseQty: (Number(qty) || 0) * map.factor, baseUnit: map.base };
}

function formatSmartQty(baseQty, baseUnit) {
  const q = Number(baseQty) || 0;
  if (baseUnit === "g" && q >= 1000) {
    return `${+(q / 1000).toFixed(2)} kg (${Math.round(q)} g)`;
  }
  if (baseUnit === "ml" && q >= 1000) {
    return `${+(q / 1000).toFixed(2)} L (${Math.round(q)} ml)`;
  }
  if (baseUnit === "un") {
    return `${+(q.toFixed(1))} un`;
  }
  return `${Math.round(q * 10) / 10} ${baseUnit}`;
}

function computeIngredientMetrics(ing) {
  const { baseQty, baseUnit } = normalizeToBase(ing.purchaseQty, ing.purchaseUnit);
  const safeBaseQty = baseQty > 0 ? baseQty : 1;
  const rawUnitCost = (Number(ing.purchasePrice) || 0) / safeBaseQty;
  const waste = Math.min(Math.max(Number(ing.wastePct) || 0, 0), 80);
  const effectiveUnitCost = rawUnitCost / (1 - waste / 100);
  return {
    ...ing,
    normalizedPurchaseQty: safeBaseQty,
    baseUnit,
    rawUnitCost,
    effectiveUnitCost,
    costPer100: baseUnit === "un" ? effectiveUnitCost : effectiveUnitCost * 100,
  };
}

function computeEquipmentMetrics(eq, shop) {
  const kwhRate = Number(shop?.electricityKwhCost) || 240;
  const gasKgRate = Number(shop?.gasKgCost) || 1850;
  let energyCostPerHour = 0;
  if (eq.energyType === "electricidad") {
    energyCostPerHour = (Number(eq.powerKw) || 0) * kwhRate;
  } else if (eq.energyType === "gas") {
    energyCostPerHour = ((Number(eq.gasGramsPerHour) || 0) / 1000) * gasKgRate;
  }
  const life = Number(eq.usefulLifeHours) || 0;
  const depreciationPerHour = life > 0 ? (Number(eq.purchasePrice) || 0) / life : 0;
  const extra = Number(eq.extraCostPerHour) || 0;
  const totalCostPerHour = energyCostPerHour + depreciationPerHour + extra;

  return {
    ...eq,
    energyCostPerHour: Math.round(energyCostPerHour),
    depreciationPerHour: Math.round(depreciationPerHour),
    totalCostPerHour: Math.round(totalCostPerHour),
  };
}

function computeFixedOverhead(expenses, shop) {
  const activeExpenses = (expenses || []).filter((e) => Number(e.activo) !== 0);
  const totalMonthlyFixed = activeExpenses.reduce((acc, e) => acc + (Number(e.monto) || 0), 0);
  const monthlyHours = Math.max(Number(shop?.monthlyWorkHours) || 120, 1);
  const fixedRatePerHour = totalMonthlyFixed / monthlyHours;
  return {
    totalMonthlyFixed: Math.round(totalMonthlyFixed),
    monthlyHours,
    fixedRatePerHour: Math.round(fixedRatePerHour),
    fixedRatePerMinute: fixedRatePerHour / 60,
  };
}

function roundCommercialCLP(amount) {
  const n = Math.round(Number(amount) || 0);
  if (n <= 0) return 0;
  if (n < 1500) return Math.ceil(n / 50) * 50;
  if (n < 10000) return Math.ceil(n / 100) * 100;
  // Redondeo amigable chileno a múltiplos de 500 o terminación 990
  const mod500 = Math.ceil(n / 500) * 500;
  return mod500;
}

function priceFromMargin(totalCost, marginPct, includeVat = false) {
  const clampedMargin = Math.min(Math.max(Number(marginPct) || 0, 5), 90);
  const netPrice = totalCost / (1 - clampedMargin / 100);
  const grossPrice = includeVat ? netPrice * 1.19 : netPrice;
  return roundCommercialCLP(grossPrice);
}

function computeRecipeCosting({ recipe, items, equipmentUsages, ingredientsMap, equipmentMap, expenses, shop, scaleFactor = 1 }) {
  const factor = Math.max(Number(scaleFactor) || 1, 0.01);
  const overhead = computeFixedOverhead(expenses, shop);
  const includeVat = Boolean(shop?.includeVat);

  let materialsCost = 0;
  let packagingCost = 0;

  const detailedItems = (items || []).map((it) => {
    const ingRaw = ingredientsMap.get(it.ingredientId);
    if (!ingRaw) {
      return { ...it, scaledQuantity: (Number(it.quantity) || 0) * factor, lineCost: 0, ingredientName: "Insumo eliminado" };
    }
    const ing = computeIngredientMetrics(ingRaw);
    const scaledQuantity = +((Number(it.quantity) || 0) * factor).toFixed(2);
    const { baseQty } = normalizeToBase(scaledQuantity, it.unit || ing.baseUnit);
    const lineCost = baseQty * ing.effectiveUnitCost;
    const isPack = Boolean(it.isPackaging) || ing.category === "empaque";

    if (isPack) packagingCost += lineCost;
    else materialsCost += lineCost;

    return {
      id: it.id,
      ingredientId: ing.id,
      ingredientName: ing.name,
      category: ing.category,
      quantity: Number(it.quantity) || 0,
      scaledQuantity,
      unit: it.unit || ing.baseUnit,
      baseQty,
      baseUnit: ing.baseUnit,
      unitCost: ing.effectiveUnitCost,
      lineCost: Math.round(lineCost),
      isPackaging: isPack,
      note: it.note || "",
    };
  });

  let equipmentCost = 0;
  const detailedEquipment = (equipmentUsages || []).map((u) => {
    const eqRaw = equipmentMap.get(u.equipmentId);
    if (!eqRaw) return { ...u, lineCost: 0, equipmentName: "Equipo eliminado" };
    const eq = computeEquipmentMetrics(eqRaw, shop);
    // El tiempo de maquinaria escala suavemente o proporcionalmente a las tandas enteras
    const batches = Math.max(1, Math.ceil(factor - 0.15));
    const scaledMinutes = (Number(u.minutesUsed) || 0) * (factor <= 1 ? 1 : batches);
    const lineCost = (scaledMinutes / 60) * eq.totalCostPerHour;
    equipmentCost += lineCost;
    return {
      id: u.id,
      equipmentId: eq.id,
      equipmentName: eq.name,
      energyType: eq.energyType,
      minutesUsed: Number(u.minutesUsed) || 0,
      scaledMinutes: Math.round(scaledMinutes),
      costPerHour: eq.totalCostPerHour,
      lineCost: Math.round(lineCost),
    };
  });

  // Mano de obra y gastos básicos (escala con economía de escala suave si hace varias tandas juntas: 1 + (factor-1)*0.75)
  const timeScale = factor <= 1 ? 1 : 1 + (factor - 1) * 0.75;
  const scaledPrepMinutes = (Number(recipe.prepMinutes) || 0) * timeScale;
  const scaledBakeMinutes = (Number(recipe.bakeMinutes) || 0) * Math.max(1, Math.ceil(factor - 0.15));

  const laborCost = (scaledPrepMinutes / 60) * (Number(shop?.hourlyLaborRate) || 4500);
  const fixedOverheadCost = (scaledPrepMinutes / 60) * overhead.fixedRatePerHour;

  const directMaterialsTotal = materialsCost + packagingCost;
  const operationalTotal = equipmentCost + fixedOverheadCost + laborCost;
  const totalCost = Math.round(directMaterialsTotal + operationalTotal);

  const scaledYieldQty = +((Number(recipe.yieldQty) || 1) * factor).toFixed(2);
  const unitCost = scaledYieldQty > 0 ? Math.round(totalCost / scaledYieldQty) : totalCost;

  const targetMargin = recipe.customMarginPct != null ? Number(recipe.customMarginPct) : (Number(shop?.defaultMarginPct) || 50);
  const wholesalePrice = priceFromMargin(totalCost, shop?.wholesaleMarginPct || 32, includeVat);
  const suggestedPrice = priceFromMargin(totalCost, targetMargin, includeVat);
  const premiumPrice = priceFromMargin(totalCost, shop?.premiumMarginPct || 65, includeVat);

  const chosenBasePrice = recipe.finalSalePrice != null && Number(recipe.finalSalePrice) > 0
    ? Math.round(Number(recipe.finalSalePrice) * factor)
    : suggestedPrice;

  const netProfitBusiness = chosenBasePrice - totalCost;
  const totalHomeIncome = Math.round(netProfitBusiness + laborCost); // Lo que queda en casa (sueldo + utilidad)
  const realMarginPct = chosenBasePrice > 0 ? +(((chosenBasePrice - totalCost) / chosenBasePrice) * 100).toFixed(1) : 0;
  const markupMultiplier = totalCost > 0 ? +(chosenBasePrice / totalCost).toFixed(2) : 0;

  return {
    scaleFactor: factor,
    scaledYieldQty,
    yieldUnit: recipe.yieldUnit || "porciones",
    items: detailedItems,
    equipment: detailedEquipment,
    breakdown: {
      materialsCost: Math.round(materialsCost),
      packagingCost: Math.round(packagingCost),
      equipmentCost: Math.round(equipmentCost),
      fixedOverheadCost: Math.round(fixedOverheadCost),
      laborCost: Math.round(laborCost),
      directMaterialsTotal: Math.round(directMaterialsTotal),
      operationalTotal: Math.round(operationalTotal),
      totalCost,
      unitCost,
      scaledPrepMinutes: Math.round(scaledPrepMinutes),
      scaledBakeMinutes: Math.round(scaledBakeMinutes),
    },
    pricing: {
      targetMarginPct: targetMargin,
      wholesalePrice,
      wholesaleUnitPrice: scaledYieldQty > 0 ? Math.round(wholesalePrice / scaledYieldQty) : wholesalePrice,
      suggestedPrice,
      suggestedUnitPrice: scaledYieldQty > 0 ? Math.round(suggestedPrice / scaledYieldQty) : suggestedPrice,
      premiumPrice,
      premiumUnitPrice: scaledYieldQty > 0 ? Math.round(premiumPrice / scaledYieldQty) : premiumPrice,
      activeSalePrice: chosenBasePrice,
      activeUnitPrice: scaledYieldQty > 0 ? Math.round(chosenBasePrice / scaledYieldQty) : chosenBasePrice,
      netProfitBusiness: Math.round(netProfitBusiness),
      totalHomeIncome,
      realMarginPct,
      markupMultiplier,
      includeVat,
    },
  };
}

/**
 * Consolida una lista de compras a partir de [{ recipeId, batches }]
 */
function buildShoppingList({ selections, recipesData, ingredientsMap }) {
  const consolidated = new Map();

  for (const sel of selections || []) {
    const batches = Number(sel.batches) || 0;
    if (batches <= 0) continue;
    const rec = recipesData.get(sel.recipeId);
    if (!rec) continue;

    for (const it of rec.items || []) {
      const ingRaw = ingredientsMap.get(it.ingredientId);
      if (!ingRaw) continue;
      const ing = computeIngredientMetrics(ingRaw);
      const { baseQty } = normalizeToBase((Number(it.quantity) || 0) * batches, it.unit || ing.baseUnit);

      if (!consolidated.has(ing.id)) {
        consolidated.set(ing.id, {
          ingredientId: ing.id,
          name: ing.name,
          category: ing.category,
          supplier: ing.supplier || "",
          baseUnit: ing.baseUnit,
          purchaseQty: ing.purchaseQty,
          purchaseUnit: ing.purchaseUnit,
          normalizedPurchaseQty: ing.normalizedPurchaseQty,
          purchasePrice: Number(ing.purchasePrice) || 0,
          stockQty: Number(ing.stockQty) || 0,
          requiredBaseQty: 0,
          usedInRecipes: [],
        });
      }
      const entry = consolidated.get(ing.id);
      entry.requiredBaseQty += baseQty;
      if (!entry.usedInRecipes.includes(rec.name)) {
        entry.usedInRecipes.push(rec.name);
      }
    }
  }

  let totalEstimatedPurchaseCLP = 0;
  let totalExactUsageCostCLP = 0;

  const list = Array.from(consolidated.values()).map((row) => {
    const missingBaseQty = Math.max(0, row.requiredBaseQty - row.stockQty);
    const packsToBuy = missingBaseQty > 0
      ? Math.ceil(missingBaseQty / (row.normalizedPurchaseQty || 1))
      : 0;
    const estimatedBuyCost = packsToBuy * row.purchasePrice;
    const exactUsageCost = (row.requiredBaseQty / (row.normalizedPurchaseQty || 1)) * row.purchasePrice;

    totalEstimatedPurchaseCLP += estimatedBuyCost;
    totalExactUsageCostCLP += exactUsageCost;

    return {
      ...row,
      requiredBaseQty: +(row.requiredBaseQty.toFixed(2)),
      requiredFormatted: formatSmartQty(row.requiredBaseQty, row.baseUnit),
      stockFormatted: formatSmartQty(row.stockQty, row.baseUnit),
      missingBaseQty: +(missingBaseQty.toFixed(2)),
      missingFormatted: formatSmartQty(missingBaseQty, row.baseUnit),
      packsToBuy,
      packLabel: `${row.purchaseQty} ${row.purchaseUnit}`,
      estimatedBuyCost: Math.round(estimatedBuyCost),
      exactUsageCost: Math.round(exactUsageCost),
    };
  });

  list.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  return {
    items: list,
    totalEstimatedPurchaseCLP: Math.round(totalEstimatedPurchaseCLP),
    totalExactUsageCostCLP: Math.round(totalExactUsageCostCLP),
  };
}

module.exports = {
  normalizeToBase,
  formatSmartQty,
  computeIngredientMetrics,
  computeEquipmentMetrics,
  computeFixedOverhead,
  computeRecipeCosting,
  buildShoppingList,
  roundCommercialCLP,
};
