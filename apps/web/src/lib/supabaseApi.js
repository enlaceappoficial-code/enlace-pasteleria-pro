import { createClient } from '@supabase/supabase-js'
import { createLocalSupabaseShim } from './localSupabaseShim'
import {
  normalizeToBase,
  computeIngredientMetrics,
  computeEquipmentMetrics,
  computeFixedOverhead,
  computeRecipeCosting,
  buildShoppingList,
} from './costingEngine'
import {
  STARTER_INGREDIENTS,
  STARTER_EQUIPMENT,
  STARTER_EXPENSES,
  buildStarterRecipes,
} from './starterKit'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

// URL de las Edge Functions de Red Social Enlace (puede coincidir o ser independiente)
const ENLACE_SOCIAL_URL = (import.meta.env.VITE_ENLACE_SUPABASE_URL || 'https://mlvzcipnjtcjabyoprrl.supabase.co').replace(/\/$/, '')
const ENLACE_SOCIAL_ANON = (import.meta.env.VITE_ENLACE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY || '').trim()

export const isCloudSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
export const isSupabaseEnabled = true

export const supabase = isCloudSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createLocalSupabaseShim()

// ─── SINCRONIZACIÓN EN TIEMPO REAL ENTRE 2 O MÁS TELÉFONOS ──────────────────
let realtimeStarted = false

export function initMultiPhoneSync() {
  if (!supabase || realtimeStarted) return
  realtimeStarted = true

  const notifySync = () => {
    window.dispatchEvent(new CustomEvent('pasteleria:cloud-sync'))
  }

  // 1. Al desbloquear el segundo teléfono o volver a la app, refresca al instante
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') notifySync()
  })
  window.addEventListener('focus', notifySync)
  window.addEventListener('online', notifySync)

  // 2. Canal Realtime de Supabase: cambios en el Teléfono 1 actualizan el Teléfono 2 en vivo
  supabase
    .channel('pasteleria-live-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pasteleria_recipes' }, notifySync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pasteleria_ingredients' }, notifySync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pasteleria_expenses' }, notifySync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pasteleria_shops' }, notifySync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pasteleria_quotes' }, notifySync)
    .subscribe()
}

// ─── MAPEADORES DB (snake_case) <-> UI (camelCase) ──────────────────────────
function mapShopFromDb(row) {
  if (!row) return null
  return {
    id: row.id,
    ownerId: row.owner_id,
    appId: row.app_id,
    businessType: row.business_type,
    planId: row.plan_id,
    name: row.name,
    slug: row.slug,
    phone: row.phone || '',
    instagram: row.instagram || '',
    city: row.city || '',
    logoUrl: row.logo_url || '',
    electricityKwhCost: Number(row.electricity_kwh_cost ?? 240),
    gasKgCost: Number(row.gas_kg_cost ?? 1850),
    hourlyLaborRate: Number(row.hourly_labor_rate ?? 4500),
    monthlyWorkHours: Number(row.monthly_work_hours ?? 120),
    defaultMarginPct: Number(row.default_margin_pct ?? 50),
    wholesaleMarginPct: Number(row.wholesale_margin_pct ?? 32),
    premiumMarginPct: Number(row.premium_margin_pct ?? 65),
    includeVat: Boolean(row.include_vat),
    enlaceProfileId: row.enlace_profile_id || null,
    enlaceTokenApp: row.enlace_token_app || null,
    enlaceDisponible: Boolean(row.enlace_disponible),
    enlaceMsg: row.enlace_msg || 'Recién horneado disponible hoy',
    enlaceLastSyncAt: row.enlace_last_sync_at || null,
    bankName: row.bank_name || '',
    bankAccountType: row.bank_account_type || '',
    bankAccountNumber: row.bank_account_number || '',
    bankRut: row.bank_rut || '',
    bankOwnerName: row.bank_owner_name || '',
    shoppingChecks: row.shopping_checks || {},
    shoppingSelections: row.shopping_selections || {},
  }
}

function mapIngFromDb(row) {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    category: row.category,
    purchaseQty: Number(row.purchase_qty),
    purchaseUnit: row.purchase_unit,
    baseUnit: row.base_unit,
    purchasePrice: Number(row.purchase_price),
    wastePct: Number(row.waste_pct || 0),
    stockQty: Number(row.stock_qty || 0),
    supplier: row.supplier || '',
  }
}

function mapEqFromDb(row) {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    energyType: row.energy_type,
    powerKw: Number(row.power_kw || 0),
    gasGramsPerHour: Number(row.gas_grams_per_hour || 0),
    purchasePrice: Number(row.purchase_price || 0),
    usefulLifeHours: Number(row.useful_life_hours || 3000),
    extraCostPerHour: Number(row.extra_cost_per_hour || 0),
  }
}

function mapExpFromDb(row) {
  return {
    id: row.id,
    shopId: row.shop_id,
    nombre: row.nombre,
    categoria: row.categoria,
    monto: Number(row.monto || 0),
    activo: Boolean(row.activo),
  }
}

function mapRecFromDb(row) {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    category: row.category,
    description: row.description || '',
    stepsText: row.steps_text || '',
    tipsText: row.tips_text || '',
    photoUrl: row.photo_url || '',
    yieldQty: Number(row.yield_qty || 1),
    yieldUnit: row.yield_unit || 'porciones',
    prepMinutes: Number(row.prep_minutes || 45),
    bakeMinutes: Number(row.bake_minutes || 30),
    customMarginPct: row.custom_margin_pct != null ? Number(row.custom_margin_pct) : null,
    finalSalePrice: row.final_sale_price != null ? Number(row.final_sale_price) : null,
    isPublicCatalog: Boolean(row.is_public_catalog),
    isPublicRecipe: Boolean(row.is_public_recipe),
    items: Array.isArray(row.items_json) ? row.items_json : [],
    equipmentUsages: Array.isArray(row.equipment_json) ? row.equipment_json : [],
    updatedAt: row.updated_at,
  }
}

function apiError(status, code, detalle) {
  throw Object.assign(new Error(code), { status, data: { error: code, detalle } })
}

async function requireUserAndShop() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) apiError(401, 'NO_AUTH')

  let { data: shopRow, error } = await supabase
    .from('pasteleria_shops')
    .select('*')
    .eq('owner_id', session.user.id)
    .maybeSingle()

  if (error) apiError(500, error.message)

  // Si el usuario fue creado desde el panel de Supabase Auth directamente, creamos su taller automático
  if (!shopRow) {
    const emailPrefix = (session.user.email || 'pasteleria').split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const autoSlug = `${emailPrefix}-${Math.floor(10 + Math.random() * 89)}`
    const { data: created, error: createErr } = await supabase
      .from('pasteleria_shops')
      .insert({
        owner_id: session.user.id,
        name: 'Mi Pastelería Artesanal',
        slug: autoSlug,
      })
      .select('*')
      .single()
    if (createErr) apiError(500, createErr.message)
    shopRow = created
    await seedShopInSupabase(shopRow.id)
  }

  initMultiPhoneSync()
  return { user: session.user, shop: mapShopFromDb(shopRow) }
}

async function loadFullContext() {
  const { user, shop } = await requireUserAndShop()
  const [ingRes, eqRes, expRes] = await Promise.all([
    supabase.from('pasteleria_ingredients').select('*').eq('shop_id', shop.id).order('category').order('name'),
    supabase.from('pasteleria_equipment').select('*').eq('shop_id', shop.id).order('name'),
    supabase.from('pasteleria_expenses').select('*').eq('shop_id', shop.id).order('monto', { ascending: false }),
  ])

  const ingredients = (ingRes.data || []).map(mapIngFromDb)
  const equipment = (eqRes.data || []).map(mapEqFromDb)
  const expenses = (expRes.data || []).map(mapExpFromDb)

  return {
    user,
    shop,
    ingredients,
    equipment,
    expenses,
    ingredientsMap: new Map(ingredients.map((i) => [i.id, i])),
    equipmentMap: new Map(equipment.map((e) => [e.id, e])),
  }
}

function hydrateRecipeClient(rec, ctx, scaleFactor = 1) {
  const costing = computeRecipeCosting({
    recipe: rec,
    items: rec.items,
    equipmentUsages: rec.equipmentUsages,
    ingredientsMap: ctx.ingredientsMap,
    equipmentMap: ctx.equipmentMap,
    expenses: ctx.expenses,
    shop: ctx.shop,
    scaleFactor,
  })
  return { ...rec, costing }
}

async function seedShopInSupabase(shopId) {
  const ingInsert = STARTER_INGREDIENTS.map(({ key, ...rest }) => ({ ...rest, shop_id: shopId }))
  const { data: insertedIngs } = await supabase.from('pasteleria_ingredients').insert(ingInsert).select('*')

  const eqInsert = STARTER_EQUIPMENT.map(({ key, ...rest }) => ({ ...rest, shop_id: shopId }))
  const { data: insertedEqs } = await supabase.from('pasteleria_equipment').insert(eqInsert).select('*')

  const expInsert = STARTER_EXPENSES.map((ex) => ({ ...ex, shop_id: shopId, activo: true }))
  await supabase.from('pasteleria_expenses').insert(expInsert)

  if (insertedIngs?.length && insertedEqs?.length) {
    const ingIdByKey = {}
    STARTER_INGREDIENTS.forEach((item, idx) => {
      if (insertedIngs[idx]) ingIdByKey[item.key] = insertedIngs[idx].id
    })
    const eqIdByKey = {}
    STARTER_EQUIPMENT.forEach((item, idx) => {
      if (insertedEqs[idx]) eqIdByKey[item.key] = insertedEqs[idx].id
    })
    const starterRecs = buildStarterRecipes(ingIdByKey, eqIdByKey).map((r) => ({ ...r, shop_id: shopId }))
    await supabase.from('pasteleria_recipes').insert(starterRecs)
  }
}

async function callEnlaceEdge(fnName, payload) {
  const headers = { 'Content-Type': 'application/json' }
  if (ENLACE_SOCIAL_ANON) headers.Authorization = `Bearer ${ENLACE_SOCIAL_ANON}`
  const res = await fetch(`${ENLACE_SOCIAL_URL}/functions/v1/${fnName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  return res.json().catch(() => null)
}

// ─── ENRUTADOR COMPLETO SUPABASE (REEMPLAZA 100% AL SERVIDOR EXPRESS) ───────
export async function handleSupabaseRequest(method, rawUrl, body = {}) {
  const [pathname, queryString] = rawUrl.split('?')
  const params = new URLSearchParams(queryString || '')

  // 1. RUTAS PÚBLICAS (Vitrina /b/:slug y Receta /r/:slug/:id)
  if (method === 'GET' && pathname.startsWith('/api/public/shop/')) {
    const slug = decodeURIComponent(pathname.replace('/api/public/shop/', ''))
    const { data, error } = await supabase.rpc('get_public_pasteleria_shop', { p_slug: slug })
    if (error || !data) apiError(404, 'SHOP_NOT_FOUND')
    return data
  }

  if (method === 'GET' && pathname.startsWith('/api/public/recipe/')) {
    const parts = pathname.replace('/api/public/recipe/', '').split('/')
    const slug = decodeURIComponent(parts[0] || '')
    const recipeId = parts[1] || ''
    const { data, error } = await supabase.rpc('get_public_pasteleria_recipe', { p_slug: slug, p_recipe_id: recipeId })
    if (error || !data) apiError(404, 'RECIPE_NOT_PUBLIC')
    return data
  }

  // 2. AUTENTICACIÓN MULTIUSUARIO SUPABASE AUTH
  if (method === 'POST' && pathname === '/api/auth/login') {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(body.email || '').trim(),
      password: String(body.password || ''),
    })
    if (error || !data?.user) apiError(401, 'INVALID_CREDENTIALS', error?.message)
    const { shop } = await requireUserAndShop()
    return { ok: true, user: { id: data.user.id, email: data.user.email }, shop }
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const cleanSlug = String(body.slug || body.shopName || 'mi-pasteleria')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')

    const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
      email: String(body.email || '').trim(),
      password: String(body.password || ''),
      options: { data: { full_name: body.fullName || 'Emprendedora' } },
    })

    if (signUpErr) {
      if (/already registered/i.test(signUpErr.message)) apiError(400, 'EMAIL_EXISTS')
      apiError(400, signUpErr.message)
    }

    const userId = signUpData?.user?.id
    if (!userId) apiError(400, 'REGISTER_ERROR')

    const { data: shopRow, error: shopErr } = await supabase
      .from('pasteleria_shops')
      .insert({
        owner_id: userId,
        owner_name: body.fullName || 'Emprendedora',
        business_type: body.businessType || 'pasteleria_panaderia',
        name: String(body.shopName || 'Mi Pastelería').trim(),
        slug: cleanSlug,
        phone: String(body.phone || '').trim(),
        instagram: String(body.instagram || '').trim(),
        city: String(body.city || 'Chile').trim(),
      })
      .select('*')
      .single()

    if (shopErr) {
      if (/duplicate|unique/i.test(shopErr.message)) {
        apiError(400, 'SLUG_EXISTS', `${cleanSlug}-${Math.floor(10 + Math.random() * 89)}`)
      }
      apiError(400, shopErr.message)
    }

    if (body.loadStarterKit !== false) {
      await seedShopInSupabase(shopRow.id)
    }

    initMultiPhoneSync()
    return { ok: true, user: { id: userId, email: body.email }, shop: mapShopFromDb(shopRow) }
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    await supabase.auth.signOut()
    return { ok: true }
  }

  // 3. TIENDA Y DASHBOARD
  if (method === 'GET' && pathname === '/api/shop') {
    const ctx = await loadFullContext()
    return { shop: ctx.shop, overhead: computeFixedOverhead(ctx.expenses, ctx.shop), cloudMode: true }
  }

  if (method === 'PATCH' && pathname === '/api/shop') {
    const { shop } = await requireUserAndShop()
    const fieldMap = {
      name: 'name',
      phone: 'phone',
      instagram: 'instagram',
      city: 'city',
      logoUrl: 'logo_url',
      businessType: 'business_type',
      electricityKwhCost: 'electricity_kwh_cost',
      gasKgCost: 'gas_kg_cost',
      hourlyLaborRate: 'hourly_labor_rate',
      monthlyWorkHours: 'monthly_work_hours',
      defaultMarginPct: 'default_margin_pct',
      wholesaleMarginPct: 'wholesale_margin_pct',
      premiumMarginPct: 'premium_margin_pct',
      includeVat: 'include_vat',
      bankName: 'bank_name',
      bankAccountType: 'bank_account_type',
      bankAccountNumber: 'bank_account_number',
      bankRut: 'bank_rut',
      bankOwnerName: 'bank_owner_name',
    }
    const patch = { updated_at: new Date().toISOString() }
    for (const [jsKey, dbKey] of Object.entries(fieldMap)) {
      if (body[jsKey] !== undefined) patch[dbKey] = body[jsKey]
    }
    const { data, error } = await supabase.from('pasteleria_shops').update(patch).eq('id', shop.id).select('*').single()
    if (error) apiError(400, error.message)
    return { ok: true, shop: mapShopFromDb(data) }
  }

  if (method === 'GET' && pathname === '/api/dashboard') {
    const ctx = await loadFullContext()
    const [recRes, quoRes] = await Promise.all([
      supabase.from('pasteleria_recipes').select('*').eq('shop_id', ctx.shop.id).order('updated_at', { ascending: false }),
      supabase.from('pasteleria_quotes').select('*').eq('shop_id', ctx.shop.id).order('created_at', { ascending: false }).limit(5),
    ])
    const recipes = (recRes.data || []).map((r) => hydrateRecipeClient(mapRecFromDb(r), ctx, 1))
    const overhead = computeFixedOverhead(ctx.expenses, ctx.shop)
    const avgMargin = recipes.length > 0
      ? +(recipes.reduce((acc, r) => acc + r.costing.pricing.realMarginPct, 0) / recipes.length).toFixed(1)
      : 0

    return {
      shop: ctx.shop,
      kpis: {
        recipesCount: recipes.length,
        ingredientsCount: ctx.ingredients.length,
        equipmentCount: ctx.equipment.length,
        monthlyFixedTotal: overhead.totalMonthlyFixed,
        fixedRatePerHour: overhead.fixedRatePerHour,
        avgMarginPct: avgMargin,
        lowStockCount: ctx.ingredients.filter((i) => i.stockQty <= 0).length,
      },
      topRecipes: recipes.slice(0, 6),
      recentQuotes: quoRes.data || [],
    }
  }

  // 4. INSUMOS Y EMPAQUES
  if (method === 'GET' && pathname === '/api/ingredients') {
    const ctx = await loadFullContext()
    return { ingredients: ctx.ingredients.map(computeIngredientMetrics) }
  }

  if (method === 'POST' && pathname === '/api/ingredients') {
    const { shop } = await requireUserAndShop()
    const { baseUnit } = normalizeToBase(body.purchaseQty, body.purchaseUnit)
    const { data, error } = await supabase
      .from('pasteleria_ingredients')
      .insert({
        shop_id: shop.id,
        name: String(body.name || '').trim(),
        category: body.category || 'secos',
        purchase_qty: Number(body.purchaseQty) || 1,
        purchase_unit: body.purchaseUnit || 'g',
        base_unit: baseUnit,
        purchase_price: Number(body.purchasePrice) || 0,
        waste_pct: Number(body.wastePct) || 0,
        stock_qty: Number(body.stockQty) || 0,
        supplier: String(body.supplier || '').trim(),
      })
      .select('*')
      .single()
    if (error) apiError(400, error.message)
    return { ok: true, ingredient: computeIngredientMetrics(mapIngFromDb(data)) }
  }

  if (pathname.startsWith('/api/ingredients/')) {
    const id = pathname.replace('/api/ingredients/', '')
    const { shop } = await requireUserAndShop()
    if (method === 'DELETE') {
      await supabase.from('pasteleria_ingredients').delete().eq('id', id).eq('shop_id', shop.id)
      return { ok: true }
    }
    if (method === 'PATCH') {
      const { baseUnit } = normalizeToBase(body.purchaseQty, body.purchaseUnit)
      const { data, error } = await supabase
        .from('pasteleria_ingredients')
        .update({
          name: String(body.name || '').trim(),
          category: body.category,
          purchase_qty: Number(body.purchaseQty),
          purchase_unit: body.purchaseUnit,
          base_unit: baseUnit,
          purchase_price: Number(body.purchasePrice),
          waste_pct: Number(body.wastePct || 0),
          stock_qty: Number(body.stockQty || 0),
          supplier: String(body.supplier || '').trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('shop_id', shop.id)
        .select('*')
        .single()
      if (error) apiError(400, error.message)
      return { ok: true, ingredient: computeIngredientMetrics(mapIngFromDb(data)) }
    }
  }

  // 5. MAQUINARIA
  if (method === 'GET' && pathname === '/api/equipment') {
    const ctx = await loadFullContext()
    return { equipment: ctx.equipment.map((eq) => computeEquipmentMetrics(eq, ctx.shop)) }
  }

  if (method === 'POST' && pathname === '/api/equipment') {
    const { shop } = await requireUserAndShop()
    const { data, error } = await supabase
      .from('pasteleria_equipment')
      .insert({
        shop_id: shop.id,
        name: String(body.name || '').trim(),
        energy_type: body.energyType || 'electricidad',
        power_kw: Number(body.powerKw || 0),
        gas_grams_per_hour: Number(body.gasGramsPerHour || 0),
        purchase_price: Number(body.purchasePrice || 0),
        useful_life_hours: Number(body.usefulLifeHours || 3000),
        extra_cost_per_hour: Number(body.extraCostPerHour || 0),
      })
      .select('*')
      .single()
    if (error) apiError(400, error.message)
    return { ok: true, equipment: computeEquipmentMetrics(mapEqFromDb(data), shop) }
  }

  if (pathname.startsWith('/api/equipment/')) {
    const id = pathname.replace('/api/equipment/', '')
    const { shop } = await requireUserAndShop()
    if (method === 'DELETE') {
      await supabase.from('pasteleria_equipment').delete().eq('id', id).eq('shop_id', shop.id)
      return { ok: true }
    }
  }

  // 6. GASTOS FIJOS MENSUALES
  if (method === 'GET' && pathname === '/api/expenses') {
    const ctx = await loadFullContext()
    return { expenses: ctx.expenses, overhead: computeFixedOverhead(ctx.expenses, ctx.shop) }
  }

  if (method === 'POST' && pathname === '/api/expenses') {
    const { shop } = await requireUserAndShop()
    await supabase.from('pasteleria_expenses').insert({
      shop_id: shop.id,
      nombre: String(body.nombre || '').trim(),
      categoria: body.categoria || 'servicios_basicos',
      monto: Number(body.monto || 0),
      activo: true,
    })
    const ctx = await loadFullContext()
    return { ok: true, expenses: ctx.expenses, overhead: computeFixedOverhead(ctx.expenses, ctx.shop) }
  }

  if (pathname.startsWith('/api/expenses/')) {
    const id = pathname.replace('/api/expenses/', '')
    const { shop } = await requireUserAndShop()
    if (method === 'DELETE') {
      await supabase.from('pasteleria_expenses').delete().eq('id', id).eq('shop_id', shop.id)
      const ctx = await loadFullContext()
      return { ok: true, expenses: ctx.expenses, overhead: computeFixedOverhead(ctx.expenses, ctx.shop) }
    }
  }

  // 7. RECETAS, ESCALADOR Y DUPLICADO
  if (method === 'GET' && pathname === '/api/recipes') {
    const ctx = await loadFullContext()
    const { data } = await supabase
      .from('pasteleria_recipes')
      .select('*')
      .eq('shop_id', ctx.shop.id)
      .order('updated_at', { ascending: false })
    return { recipes: (data || []).map((r) => hydrateRecipeClient(mapRecFromDb(r), ctx, 1)) }
  }

  if (method === 'POST' && pathname === '/api/recipes') {
    const ctx = await loadFullContext()
    const tempRec = {
      yieldQty: Number(body.yieldQty || 1),
      yieldUnit: body.yieldUnit || 'porciones',
      prepMinutes: Number(body.prepMinutes || 45),
      bakeMinutes: Number(body.bakeMinutes || 30),
      customMarginPct: body.customMarginPct != null ? Number(body.customMarginPct) : null,
      finalSalePrice: body.finalSalePrice ? Number(body.finalSalePrice) : null,
    }
    const calc = computeRecipeCosting({
      recipe: tempRec,
      items: body.items || [],
      equipmentUsages: body.equipmentUsages || [],
      ingredientsMap: ctx.ingredientsMap,
      equipmentMap: ctx.equipmentMap,
      expenses: ctx.expenses,
      shop: ctx.shop,
      scaleFactor: 1,
    })

    const { data, error } = await supabase
      .from('pasteleria_recipes')
      .insert({
        shop_id: ctx.shop.id,
        name: String(body.name || '').trim(),
        category: body.category || 'Tortas y Pasteles',
        description: body.description || '',
        steps_text: body.stepsText || '',
        tips_text: body.tipsText || '',
        photo_url: body.photoUrl || null,
        yield_qty: tempRec.yieldQty,
        yield_unit: tempRec.yieldUnit,
        prep_minutes: tempRec.prepMinutes,
        bake_minutes: tempRec.bakeMinutes,
        custom_margin_pct: tempRec.customMarginPct,
        final_sale_price: tempRec.finalSalePrice,
        cached_sale_price: calc.pricing.activeSalePrice,
        is_public_catalog: body.isPublicCatalog !== false,
        is_public_recipe: body.isPublicRecipe !== false,
        items_json: body.items || [],
        equipment_json: body.equipmentUsages || [],
      })
      .select('*')
      .single()

    if (error) apiError(400, error.message)
    return { ok: true, recipe: hydrateRecipeClient(mapRecFromDb(data), ctx, 1) }
  }

  if (pathname.startsWith('/api/recipes/')) {
    const rest = pathname.replace('/api/recipes/', '')
    const isDuplicate = rest.endsWith('/duplicate')
    const id = isDuplicate ? rest.replace('/duplicate', '') : rest
    const ctx = await loadFullContext()

    const { data: existingRow } = await supabase
      .from('pasteleria_recipes')
      .select('*')
      .eq('id', id)
      .eq('shop_id', ctx.shop.id)
      .maybeSingle()

    if (!existingRow) apiError(404, 'NOT_FOUND')
    const existing = mapRecFromDb(existingRow)

    if (method === 'GET') {
      const factor = Number(params.get('scale')) || 1
      return { recipe: hydrateRecipeClient(existing, ctx, factor) }
    }

    if (method === 'DELETE') {
      await supabase.from('pasteleria_recipes').delete().eq('id', id).eq('shop_id', ctx.shop.id)
      return { ok: true }
    }

    if (method === 'POST' && isDuplicate) {
      const factor = Math.max(Number(body.scaleFactor) || 1, 0.1)
      const newYield = +(existing.yieldQty * factor).toFixed(1)
      const scaledItems = (existing.items || []).map((it) => ({
        ...it,
        quantity: +((Number(it.quantity) || 0) * factor).toFixed(2),
      }))
      const tempRec = {
        ...existing,
        yieldQty: newYield,
        prepMinutes: Math.round(existing.prepMinutes * (factor <= 1 ? 1 : 1 + (factor - 1) * 0.75)),
        finalSalePrice: existing.finalSalePrice ? Math.round(existing.finalSalePrice * factor) : null,
      }
      const calc = computeRecipeCosting({
        recipe: tempRec,
        items: scaledItems,
        equipmentUsages: existing.equipmentUsages,
        ingredientsMap: ctx.ingredientsMap,
        equipmentMap: ctx.equipmentMap,
        expenses: ctx.expenses,
        shop: ctx.shop,
        scaleFactor: 1,
      })

      const { data: dupRow, error } = await supabase
        .from('pasteleria_recipes')
        .insert({
          shop_id: ctx.shop.id,
          name: body.newName || `${existing.name} (${newYield} ${existing.yieldUnit})`,
          category: existing.category,
          description: existing.description,
          steps_text: existing.stepsText,
          tips_text: existing.tipsText,
          photo_url: existing.photoUrl || null,
          yield_qty: newYield,
          yield_unit: existing.yieldUnit,
          prep_minutes: tempRec.prepMinutes,
          bake_minutes: existing.bakeMinutes,
          custom_margin_pct: existing.customMarginPct,
          final_sale_price: tempRec.finalSalePrice,
          cached_sale_price: calc.pricing.activeSalePrice,
          is_public_catalog: existing.isPublicCatalog,
          is_public_recipe: existing.isPublicRecipe,
          items_json: scaledItems,
          equipment_json: existing.equipmentUsages || [],
        })
        .select('*')
        .single()
      if (error) apiError(400, error.message)
      return { ok: true, recipe: hydrateRecipeClient(mapRecFromDb(dupRow), ctx, 1) }
    }

    if (method === 'PATCH') {
      const merged = {
        ...existing,
        ...body,
        items: body.items !== undefined ? body.items : existing.items,
        equipmentUsages: body.equipmentUsages !== undefined ? body.equipmentUsages : existing.equipmentUsages,
      }
      const calc = computeRecipeCosting({
        recipe: merged,
        items: merged.items,
        equipmentUsages: merged.equipmentUsages,
        ingredientsMap: ctx.ingredientsMap,
        equipmentMap: ctx.equipmentMap,
        expenses: ctx.expenses,
        shop: ctx.shop,
        scaleFactor: 1,
      })

      const { data: upd, error } = await supabase
        .from('pasteleria_recipes')
        .update({
          name: String(merged.name || '').trim(),
          category: merged.category,
          description: merged.description || '',
          steps_text: merged.stepsText || '',
          tips_text: merged.tipsText || '',
          photo_url: merged.photoUrl || null,
          yield_qty: Number(merged.yieldQty || 1),
          yield_unit: merged.yieldUnit || 'porciones',
          prep_minutes: Number(merged.prepMinutes || 45),
          bake_minutes: Number(merged.bakeMinutes || 30),
          custom_margin_pct: merged.customMarginPct != null ? Number(merged.customMarginPct) : null,
          final_sale_price: merged.finalSalePrice ? Number(merged.finalSalePrice) : null,
          cached_sale_price: calc.pricing.activeSalePrice,
          is_public_catalog: Boolean(merged.isPublicCatalog),
          is_public_recipe: Boolean(merged.isPublicRecipe),
          items_json: merged.items || [],
          equipment_json: merged.equipmentUsages || [],
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('shop_id', ctx.shop.id)
        .select('*')
        .single()
      if (error) apiError(400, error.message)
      return { ok: true, recipe: hydrateRecipeClient(mapRecFromDb(upd), ctx, 1) }
    }
  }

  // 8. LISTA DE COMPRAS SINCRONIZADA ENTRE LOS DOS TELÉFONOS
  if (method === 'POST' && pathname === '/api/shopping-list/calculate') {
    const ctx = await loadFullContext()
    const { data: recRows } = await supabase.from('pasteleria_recipes').select('*').eq('shop_id', ctx.shop.id)
    const recipesData = new Map()
    for (const r of recRows || []) {
      const mapped = mapRecFromDb(r)
      recipesData.set(mapped.id, mapped)
    }

    let selections = body.selections
    if (body.saveSelections && Array.isArray(selections)) {
      const selMap = {}
      selections.forEach((s) => { if (s.batches > 0) selMap[s.recipeId] = s.batches })
      await supabase.from('pasteleria_shops').update({ shopping_selections: selMap, updated_at: new Date().toISOString() }).eq('id', ctx.shop.id)
    } else if ((!selections || selections.length === 0) && ctx.shop.shoppingSelections && Object.keys(ctx.shop.shoppingSelections).length > 0) {
      selections = Object.entries(ctx.shop.shoppingSelections).map(([recipeId, batches]) => ({ recipeId, batches: Number(batches) }))
    }

    const summary = buildShoppingList({
      selections: selections || [],
      recipesData,
      ingredientsMap: ctx.ingredientsMap,
    })

    return {
      ...summary,
      checks: ctx.shop.shoppingChecks || {},
      savedSelections: ctx.shop.shoppingSelections || {},
    }
  }

  if (method === 'PATCH' && pathname === '/api/shopping-list/checks') {
    const { shop } = await requireUserAndShop()
    await supabase
      .from('pasteleria_shops')
      .update({ shopping_checks: body.checks || {}, updated_at: new Date().toISOString() })
      .eq('id', shop.id)
    return { ok: true }
  }

  // 9. COTIZACIONES / PRESUPUESTOS
  if (method === 'GET' && pathname === '/api/quotes') {
    const { shop } = await requireUserAndShop()
    const { data } = await supabase.from('pasteleria_quotes').select('*').eq('shop_id', shop.id).order('created_at', { ascending: false })
    return {
      quotes: (data || []).map((q) => ({
        id: q.id,
        clientName: q.client_name,
        clientPhone: q.client_phone,
        eventDate: q.event_date,
        items: q.items_json || [],
        extraDecor: Number(q.extra_decor || 0),
        deliveryFee: Number(q.delivery_fee || 0),
        discount: Number(q.discount || 0),
        totalCost: Number(q.total_cost || 0),
        totalPrice: Number(q.total_price || 0),
        depositPct: Number(q.deposit_pct || 50),
        notes: q.notes || '',
        status: q.status,
      })),
    }
  }

  if (method === 'POST' && pathname === '/api/quotes') {
    const { shop } = await requireUserAndShop()
    const items = body.items || []
    const itemsCost = items.reduce((a, i) => a + (Number(i.unitCost) || 0) * (Number(i.qty) || 1), 0)
    const itemsPrice = items.reduce((a, i) => a + (Number(i.unitPrice) || 0) * (Number(i.qty) || 1), 0)
    const totalPrice = Math.max(0, Math.round(itemsPrice + Number(body.extraDecor || 0) + Number(body.deliveryFee || 0) - Number(body.discount || 0)))

    const { data, error } = await supabase
      .from('pasteleria_quotes')
      .insert({
        shop_id: shop.id,
        client_name: body.clientName,
        client_phone: body.clientPhone || '',
        event_date: body.eventDate || '',
        items_json: items,
        extra_decor: Number(body.extraDecor || 0),
        delivery_fee: Number(body.deliveryFee || 0),
        discount: Number(body.discount || 0),
        total_cost: Math.round(itemsCost),
        total_price: totalPrice,
        deposit_pct: Number(body.depositPct || 50),
        notes: body.notes || '',
        status: 'PENDIENTE',
      })
      .select('*')
      .single()
    if (error) apiError(400, error.message)
    return {
      ok: true,
      quote: {
        id: data.id,
        clientName: data.client_name,
        clientPhone: data.client_phone,
        eventDate: data.event_date,
        items: data.items_json || [],
        extraDecor: Number(data.extra_decor || 0),
        deliveryFee: Number(data.delivery_fee || 0),
        discount: Number(data.discount || 0),
        totalPrice: Number(data.total_price || 0),
        depositPct: Number(data.deposit_pct || 50),
        notes: data.notes || '',
        status: data.status,
      },
    }
  }

  if (pathname.startsWith('/api/quotes/')) {
    const id = pathname.replace('/api/quotes/', '')
    const { shop } = await requireUserAndShop()
    if (method === 'DELETE') {
      await supabase.from('pasteleria_quotes').delete().eq('id', id).eq('shop_id', shop.id)
      return { ok: true }
    }
    if (method === 'PATCH') {
      await supabase.from('pasteleria_quotes').update({ status: body.status, updated_at: new Date().toISOString() }).eq('id', id).eq('shop_id', shop.id)
      return { ok: true }
    }
  }

  // 10. CONEXIÓN RED SOCIAL ENLACE (DIRECTA A EDGE FUNCTIONS SUPABASE)
  if (method === 'GET' && pathname === '/api/enlace/status') {
    const { shop } = await requireUserAndShop()
    return {
      connected: Boolean(shop.enlaceTokenApp),
      enlaceProfileId: shop.enlaceProfileId,
      disponible: Boolean(shop.enlaceDisponible),
      msg: shop.enlaceMsg,
      lastSyncAt: shop.enlaceLastSyncAt,
      queue: 0,
    }
  }

  if (method === 'POST' && pathname === '/api/enlace/link') {
    const { shop } = await requireUserAndShop()
    let tokenApp = null
    if (body.code === '000000') {
      tokenApp = `demo_enlace_token_${shop.slug}`
    } else {
      const res = await callEnlaceEdge('enlace-vincular', {
        telefono: body.telefono,
        profile_id: body.telefono,
        codigo: body.code,
        app_slug: 'pasteleria',
      })
      if (!res?.ok || !res?.token_app) {
        apiError(400, res?.error || 'LINK_FAILED', res?.detalle || 'Verifica tu código en Red Enlace.')
      }
      tokenApp = res.token_app
    }

    await supabase.from('pasteleria_shops').update({
      enlace_profile_id: body.telefono,
      enlace_token_app: tokenApp,
      enlace_disponible: true,
      enlace_last_sync_at: new Date().toISOString(),
    }).eq('id', shop.id)

    return { ok: true }
  }

  if (method === 'POST' && pathname === '/api/enlace/unlink') {
    const { shop } = await requireUserAndShop()
    await supabase.from('pasteleria_shops').update({
      enlace_profile_id: null,
      enlace_token_app: null,
      enlace_disponible: false,
    }).eq('id', shop.id)
    return { ok: true }
  }

  if (method === 'POST' && pathname === '/api/enlace/toggle') {
    const { shop } = await requireUserAndShop()
    const disponible = Boolean(body.disponible)
    const msg = body.msg || shop.enlaceMsg
    await supabase.from('pasteleria_shops').update({
      enlace_disponible: disponible,
      enlace_msg: msg,
      enlace_last_sync_at: new Date().toISOString(),
    }).eq('id', shop.id)

    if (shop.enlaceTokenApp && !String(shop.enlaceTokenApp).startsWith('demo_')) {
      await callEnlaceEdge('enlace-api', { action: 'disponibilidad', token: shop.enlaceTokenApp, data: { disponible, msg } })
    }
    return { ok: true, disponible, msg }
  }

  if (method === 'POST' && pathname === '/api/enlace/publish-recipe') {
    const ctx = await loadFullContext()
    const { data: recRow } = await supabase.from('pasteleria_recipes').select('*').eq('id', body.recipeId).eq('shop_id', ctx.shop.id).single()
    if (!recRow) apiError(404, 'RECIPE_NOT_FOUND')
    const rec = hydrateRecipeClient(mapRecFromDb(recRow), ctx, 1)

    if (ctx.shop.enlaceTokenApp && !String(ctx.shop.enlaceTokenApp).startsWith('demo_')) {
      const ingLines = rec.costing.items.filter((i) => !i.isPackaging).map((i) => `• ${i.scaledQuantity} ${i.unit} de ${i.ingredientName}`).join('\n')
      const desc = [
        body.customComment || '',
        `🧁 RECETA: ${rec.name} (${rec.yieldQty} ${rec.yieldUnit})`,
        `🥣 Ingredientes:\n${ingLines}`,
        rec.stepsText ? `👩‍🍳 Preparación:\n${rec.stepsText}` : '',
        body.includePrice ? `💛 Encárgala lista por $${rec.costing.pricing.activeSalePrice.toLocaleString('es-CL')}` : '',
      ].filter(Boolean).join('\n\n')

      await callEnlaceEdge('enlace-api', {
        action: 'publicar-foto',
        token: ctx.shop.enlaceTokenApp,
        data: {
          fotos: rec.photoUrl ? [rec.photoUrl] : [],
          titulo: `${rec.name} · ${ctx.shop.name}`,
          descripcion: desc.slice(0, 1800),
          precio: rec.costing.pricing.activeSalePrice,
          categoria: 'receta_pasteleria',
        },
      })
    }
    return { ok: true }
  }

  if (method === 'POST' && pathname === '/api/enlace/publish-offer') {
    const { shop } = await requireUserAndShop()
    if (shop.enlaceTokenApp && !String(shop.enlaceTokenApp).startsWith('demo_')) {
      await callEnlaceEdge('enlace-api', { action: 'publicar-oferta', token: shop.enlaceTokenApp, data: body })
    }
    return { ok: true }
  }

  if (method === 'POST' && pathname === '/api/enlace/sync-catalog') {
    const ctx = await loadFullContext()
    const { data: recRows } = await supabase.from('pasteleria_recipes').select('*').eq('shop_id', ctx.shop.id).eq('is_public_catalog', true)
    const items = (recRows || []).map((r) => {
      const h = hydrateRecipeClient(mapRecFromDb(r), ctx, 1)
      return { nombre: h.name, precio: h.costing.pricing.activeSalePrice, disponible: true }
    })
    if (ctx.shop.enlaceTokenApp && !String(ctx.shop.enlaceTokenApp).startsWith('demo_')) {
      await callEnlaceEdge('enlace-api', { action: 'sync-catalogo', token: ctx.shop.enlaceTokenApp, data: { items } })
    }
    return { ok: true }
  }

  apiError(404, 'UNKNOWN_ENDPOINT', pathname)
}
