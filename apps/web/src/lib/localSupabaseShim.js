const DB_KEY = 'enlace_pasteleria_local_db_v1'
const SESSION_KEY = 'enlace_pasteleria_local_session_v1'

const TABLE_DEFAULTS = {
  pasteleria_shops: () => ({
    owner_name: 'Emprendedora',
    app_id: 'PASTELERIA',
    business_type: 'pasteleria_panaderia',
    plan_id: 'PRO',
    phone: '',
    instagram: '',
    city: 'Chile',
    logo_url: null,
    electricity_kwh_cost: 240,
    gas_kg_cost: 1850,
    hourly_labor_rate: 4500,
    monthly_work_hours: 120,
    default_margin_pct: 50,
    wholesale_margin_pct: 32,
    premium_margin_pct: 65,
    include_vat: false,
    enlace_profile_id: null,
    enlace_token_app: null,
    enlace_disponible: false,
    enlace_msg: 'Recién horneado disponible hoy',
    enlace_last_sync_at: null,
    bank_name: null,
    bank_account_type: null,
    bank_account_number: null,
    bank_rut: null,
    bank_owner_name: null,
    shopping_checks: {},
    shopping_selections: {},
  }),
  pasteleria_ingredients: () => ({
    category: 'secos',
    purchase_qty: 1000,
    purchase_unit: 'g',
    base_unit: 'g',
    purchase_price: 0,
    waste_pct: 0,
    stock_qty: 0,
    supplier: '',
  }),
  pasteleria_equipment: () => ({
    energy_type: 'electricidad',
    power_kw: 0,
    gas_grams_per_hour: 0,
    purchase_price: 0,
    useful_life_hours: 3000,
    extra_cost_per_hour: 0,
  }),
  pasteleria_expenses: () => ({
    categoria: 'servicios_basicos',
    monto: 0,
    activo: true,
  }),
  pasteleria_recipes: () => ({
    category: 'Tortas y Pasteles',
    description: '',
    steps_text: '',
    tips_text: '',
    photo_url: null,
    yield_qty: 1,
    yield_unit: 'porciones',
    prep_minutes: 45,
    bake_minutes: 30,
    custom_margin_pct: null,
    final_sale_price: null,
    cached_sale_price: 0,
    is_public_catalog: true,
    is_public_recipe: true,
    items_json: [],
    equipment_json: [],
  }),
  pasteleria_quotes: () => ({
    client_phone: '',
    event_date: '',
    items_json: [],
    extra_decor: 0,
    delivery_fee: 0,
    discount: 0,
    total_cost: 0,
    total_price: 0,
    deposit_pct: 50,
    notes: '',
    status: 'PENDIENTE',
  }),
}

function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.users) return parsed
    }
  } catch {
    // fallback
  }

  const initial = {
    users: [
      {
        id: '00000000-0000-4000-8000-000000000001',
        email: 'admin@enlace.cl',
        password: '',
        user_metadata: { full_name: 'Pastelería Demo Enlace' },
      },
    ],
    pasteleria_shops: [],
    pasteleria_ingredients: [],
    pasteleria_equipment: [],
    pasteleria_expenses: [],
    pasteleria_recipes: [],
    pasteleria_quotes: [],
  }
  saveDb(initial)
  return initial
}

function saveDb(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // ignore quota
  }
}

function createQueryBuilder(table) {
  const state = {
    op: 'select',
    payload: null,
    filters: [],
    orders: [],
    limitCount: null,
    mode: 'list', // 'list' | 'single' | 'maybeSingle'
  }

  const execute = async () => {
    const db = loadDb()
    const rows = Array.isArray(db[table]) ? db[table] : []
    const matches = (r) => state.filters.every(([col, val]) => String(r[col] ?? '') === String(val ?? ''))
    const nowIso = new Date().toISOString()

    if (state.op === 'insert') {
      const items = Array.isArray(state.payload) ? state.payload : [state.payload]
      const defaultsFn = TABLE_DEFAULTS[table] || (() => ({}))
      const inserted = []

      for (const item of items) {
        if (table === 'pasteleria_shops' && item.slug) {
          const slugExists = rows.some((r) => String(r.slug).toLowerCase() === String(item.slug).toLowerCase())
          if (slugExists) {
            return { data: null, error: { message: 'duplicate key value violates unique constraint "slug"' } }
          }
        }
        const row = {
          ...defaultsFn(),
          ...item,
          id: item.id || makeId(),
          created_at: item.created_at || nowIso,
          updated_at: item.updated_at || nowIso,
        }
        rows.push(row)
        inserted.push(row)
      }
      db[table] = rows
      saveDb(db)

      if (state.mode === 'single' || state.mode === 'maybeSingle') {
        return { data: inserted[0] || null, error: null }
      }
      return { data: inserted, error: null }
    }

    if (state.op === 'update') {
      const updated = []
      for (let i = 0; i < rows.length; i++) {
        if (matches(rows[i])) {
          rows[i] = { ...rows[i], ...state.payload, updated_at: state.payload?.updated_at || nowIso }
          updated.push(rows[i])
        }
      }
      db[table] = rows
      saveDb(db)
      if (state.mode === 'single' || state.mode === 'maybeSingle') {
        return { data: updated[0] || null, error: null }
      }
      return { data: updated, error: null }
    }

    if (state.op === 'delete') {
      const kept = []
      const removed = []
      for (const r of rows) {
        if (matches(r)) removed.push(r)
        else kept.push(r)
      }
      db[table] = kept
      saveDb(db)
      return { data: removed, error: null }
    }

    // SELECT
    let result = rows.filter(matches)
    if (state.orders.length > 0) {
      result = [...result].sort((a, b) => {
        for (const { col, ascending } of state.orders) {
          const va = a[col] ?? ''
          const vb = b[col] ?? ''
          if (va < vb) return ascending ? -1 : 1
          if (va > vb) return ascending ? 1 : -1
        }
        return 0
      })
    }

    if (state.limitCount != null) {
      result = result.slice(0, state.limitCount)
    }

    if (state.mode === 'single') {
      if (!result[0]) return { data: null, error: { message: 'Row not found' } }
      return { data: result[0], error: null }
    }
    if (state.mode === 'maybeSingle') {
      return { data: result[0] || null, error: null }
    }
    return { data: result, error: null }
  }

  const builder = {
    select() {
      return builder
    },
    insert(payload) {
      state.op = 'insert'
      state.payload = payload
      return builder
    },
    update(payload) {
      state.op = 'update'
      state.payload = payload
      return builder
    },
    delete() {
      state.op = 'delete'
      return builder
    },
    eq(col, val) {
      state.filters.push([col, val])
      return builder
    },
    order(col, opts = {}) {
      state.orders.push({ col, ascending: opts.ascending !== false })
      return builder
    },
    limit(n) {
      state.limitCount = Number(n)
      return builder
    },
    single() {
      state.mode = 'single'
      return builder
    },
    maybeSingle() {
      state.mode = 'maybeSingle'
      return builder
    },
    then(onFulfilled, onRejected) {
      return execute().then(onFulfilled, onRejected)
    },
  }

  return builder
}

export function createLocalSupabaseShim() {
  return {
    from(table) {
      return createQueryBuilder(table)
    },
    channel() {
      const ch = {
        on() {
          return ch
        },
        subscribe() {
          return ch
        },
      }
      return ch
    },
    async rpc(fnName, args = {}) {
      const db = loadDb()
      if (fnName === 'get_public_pasteleria_shop') {
        const slug = String(args.p_slug || '').trim().toLowerCase()
        const shopRow = db.pasteleria_shops.find((s) => String(s.slug).toLowerCase() === slug)
        if (!shopRow) return { data: null, error: null }

        const catalog = db.pasteleria_recipes
          .filter((r) => r.shop_id === shopRow.id && r.is_public_catalog)
          .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
          .map((r) => {
            const salePrice = Number(r.final_sale_price || r.cached_sale_price || 0)
            const yieldQty = Number(r.yield_qty || 1)
            return {
              id: r.id,
              name: r.name,
              category: r.category,
              description: r.description || '',
              photoUrl: r.photo_url || '',
              yieldQty,
              yieldUnit: r.yield_unit || 'porciones',
              salePrice,
              unitPrice: yieldQty > 0 ? Math.round(salePrice / yieldQty) : 0,
              isPublicRecipe: Boolean(r.is_public_recipe),
            }
          })

        return {
          data: {
            shop: {
              id: shopRow.id,
              name: shopRow.name,
              slug: shopRow.slug,
              phone: shopRow.phone || '',
              instagram: shopRow.instagram || '',
              city: shopRow.city || '',
              logoUrl: shopRow.logo_url || '',
              businessType: shopRow.business_type,
              enlaceDisponible: Boolean(shopRow.enlace_disponible),
              enlaceMsg: shopRow.enlace_msg || 'Recién horneado disponible hoy',
            },
            catalog,
          },
          error: null,
        }
      }

      if (fnName === 'get_public_pasteleria_recipe') {
        const slug = String(args.p_slug || '').trim().toLowerCase()
        const shopRow = db.pasteleria_shops.find((s) => String(s.slug).toLowerCase() === slug)
        if (!shopRow) return { data: null, error: null }

        const rec = db.pasteleria_recipes.find(
          (r) => r.id === args.p_recipe_id && r.shop_id === shopRow.id && r.is_public_recipe
        )
        if (!rec) return { data: null, error: null }

        const ingsById = new Map(db.pasteleria_ingredients.map((i) => [String(i.id), i]))
        const ingredients = (rec.items_json || [])
          .filter((it) => {
            const ing = ingsById.get(String(it.ingredientId))
            return !it.isPackaging && (ing?.category || '') !== 'empaque'
          })
          .map((it) => {
            const ing = ingsById.get(String(it.ingredientId))
            return {
              name: ing?.name || it.ingredientName || 'Ingrediente',
              quantity: Number(it.quantity || 0),
              unit: it.unit || 'g',
              note: it.note || '',
            }
          })

        return {
          data: {
            shop: {
              id: shopRow.id,
              name: shopRow.name,
              slug: shopRow.slug,
              phone: shopRow.phone || '',
              instagram: shopRow.instagram || '',
              city: shopRow.city || '',
              logoUrl: shopRow.logo_url || '',
            },
            recipe: {
              id: rec.id,
              name: rec.name,
              category: rec.category,
              description: rec.description || '',
              stepsText: rec.steps_text || '',
              tipsText: rec.tips_text || '',
              photoUrl: rec.photo_url || '',
              yieldQty: Number(rec.yield_qty || 1),
              yieldUnit: rec.yield_unit || 'porciones',
              prepMinutes: Number(rec.prep_minutes || 45),
              bakeMinutes: Number(rec.bake_minutes || 30),
              salePrice: Number(rec.final_sale_price || rec.cached_sale_price || 0),
              ingredients,
            },
          },
          error: null,
        }
      }

      return { data: null, error: null }
    },
    auth: {
      async getSession() {
        try {
          const raw = localStorage.getItem(SESSION_KEY)
          if (raw) {
            const user = JSON.parse(raw)
            if (user?.id) return { data: { session: { user } }, error: null }
          }
        } catch {
          // ignore
        }
        return { data: { session: null }, error: null }
      },
      async signInWithPassword({ email, password }) {
        const cleanEmail = String(email || '').trim().toLowerCase()
        const db = loadDb()
        let user = db.users.find((u) => u.email.toLowerCase() === cleanEmail)

        if (cleanEmail === 'admin@enlace.cl' && (password === 'admin123' || !user?.password)) {
          if (!user) {
            user = {
              id: '00000000-0000-4000-8000-000000000001',
              email: 'admin@enlace.cl',
              password: '',
              user_metadata: { full_name: 'Pastelería Demo Enlace' },
            }
            db.users.push(user)
            saveDb(db)
          }
          localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, email: user.email }))
          return { data: { user: { id: user.id, email: user.email } }, error: null }
        }

        if (!user || user.password !== String(password || '')) {
          return { data: { user: null }, error: { message: 'Invalid login credentials' } }
        }

        localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, email: user.email }))
        return { data: { user: { id: user.id, email: user.email } }, error: null }
      },
      async signUp({ email, password, options }) {
        const cleanEmail = String(email || '').trim().toLowerCase()
        if (!cleanEmail || !password) {
          return { data: null, error: { message: 'Completa correo y contraseña' } }
        }
        const db = loadDb()
        if (db.users.some((u) => u.email.toLowerCase() === cleanEmail && u.password)) {
          return { data: null, error: { message: 'User already registered' } }
        }
        const existingIdx = db.users.findIndex((u) => u.email.toLowerCase() === cleanEmail)
        const user = {
          id: existingIdx >= 0 ? db.users[existingIdx].id : makeId(),
          email: cleanEmail,
          password: String(password),
          user_metadata: options?.data || {},
        }
        if (existingIdx >= 0) db.users[existingIdx] = user
        else db.users.push(user)
        saveDb(db)
        localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, email: user.email }))
        return { data: { user: { id: user.id, email: user.email } }, error: null }
      },
      async signOut() {
        localStorage.removeItem(SESSION_KEY)
        return { error: null }
      },
    },
  }
}
