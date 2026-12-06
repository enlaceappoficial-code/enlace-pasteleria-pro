-- ============================================================================
-- ENLACE PASTELERÍA & PANADERÍA PRO — SCHEMA COMPLETO PARA SUPABASE
-- ============================================================================
-- Instrucciones:
-- 1. Abre tu proyecto en Supabase (puede ser un proyecto nuevo o el existente,
--    todas las tablas llevan prefijo `pasteleria_` para no chocar con nada).
-- 2. Ve a "SQL Editor" -> "New query", pega todo este archivo y presiona "Run".
-- 3. En Authentication -> Providers -> Email: desactiva "Confirm email" si
--    quieres que al registrarse entren directo sin esperar correo de confirmación.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLA: pasteleria_shops (1 Taller / Pastelería por cuenta de usuario)
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade unique,
  owner_name text default 'Emprendedora',
  app_id text not null default 'PASTELERIA',
  business_type text not null default 'pasteleria_panaderia',
  plan_id text not null default 'PRO',
  name text not null,
  slug text not null unique,
  phone text default '',
  instagram text default '',
  city text default 'Chile',
  logo_url text,
  electricity_kwh_cost numeric not null default 240,
  gas_kg_cost numeric not null default 1850,
  hourly_labor_rate numeric not null default 4500,
  monthly_work_hours numeric not null default 120,
  default_margin_pct numeric not null default 50,
  wholesale_margin_pct numeric not null default 32,
  premium_margin_pct numeric not null default 65,
  include_vat boolean not null default false,
  enlace_profile_id text,
  enlace_token_app text,
  enlace_disponible boolean not null default false,
  enlace_msg text not null default 'Recién horneado disponible hoy',
  enlace_last_sync_at timestamptz,
  bank_name text,
  bank_account_type text,
  bank_account_number text,
  bank_rut text,
  bank_owner_name text,
  shopping_checks jsonb not null default '{}'::jsonb,
  shopping_selections jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pasteleria_shops enable row level security;

drop policy if exists "pasteleria_shops_owner_all" on public.pasteleria_shops;
create policy "pasteleria_shops_owner_all"
  on public.pasteleria_shops
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Función helper para obtener el shop_id del usuario autenticado
create or replace function public.get_my_pasteleria_shop_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.pasteleria_shops where owner_id = auth.uid() limit 1
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLA: pasteleria_ingredients (Insumos y Cajas/Empaques)
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_ingredients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.pasteleria_shops(id) on delete cascade,
  name text not null,
  category text not null default 'secos',
  purchase_qty numeric not null default 1000,
  purchase_unit text not null default 'g',
  base_unit text not null default 'g',
  purchase_price numeric not null default 0,
  waste_pct numeric not null default 0,
  stock_qty numeric not null default 0,
  supplier text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pasteleria_ing_shop on public.pasteleria_ingredients(shop_id);
alter table public.pasteleria_ingredients enable row level security;

drop policy if exists "pasteleria_ingredients_owner_all" on public.pasteleria_ingredients;
create policy "pasteleria_ingredients_owner_all"
  on public.pasteleria_ingredients
  for all
  using (shop_id = public.get_my_pasteleria_shop_id())
  with check (shop_id = public.get_my_pasteleria_shop_id());

-- ----------------------------------------------------------------------------
-- 3. TABLA: pasteleria_equipment (Hornos, Batidoras, Frío y Energía)
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_equipment (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.pasteleria_shops(id) on delete cascade,
  name text not null,
  energy_type text not null default 'electricidad',
  power_kw numeric not null default 0,
  gas_grams_per_hour numeric not null default 0,
  purchase_price numeric not null default 0,
  useful_life_hours numeric not null default 3000,
  extra_cost_per_hour numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pasteleria_eq_shop on public.pasteleria_equipment(shop_id);
alter table public.pasteleria_equipment enable row level security;

drop policy if exists "pasteleria_equipment_owner_all" on public.pasteleria_equipment;
create policy "pasteleria_equipment_owner_all"
  on public.pasteleria_equipment
  for all
  using (shop_id = public.get_my_pasteleria_shop_id())
  with check (shop_id = public.get_my_pasteleria_shop_id());

-- ----------------------------------------------------------------------------
-- 4. TABLA: pasteleria_expenses (Luz, Agua, Gas, Internet, Arriendo)
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.pasteleria_shops(id) on delete cascade,
  nombre text not null,
  categoria text not null default 'servicios_basicos',
  monto numeric not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pasteleria_exp_shop on public.pasteleria_expenses(shop_id);
alter table public.pasteleria_expenses enable row level security;

drop policy if exists "pasteleria_expenses_owner_all" on public.pasteleria_expenses;
create policy "pasteleria_expenses_owner_all"
  on public.pasteleria_expenses
  for all
  using (shop_id = public.get_my_pasteleria_shop_id())
  with check (shop_id = public.get_my_pasteleria_shop_id());

-- ----------------------------------------------------------------------------
-- 5. TABLA: pasteleria_recipes (Recetario + Escandallo + Difusión)
--    Guardamos items_json y equipment_json directamente dentro de la receta
--    para sincronización atómica e instantánea entre 2 o más teléfonos.
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_recipes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.pasteleria_shops(id) on delete cascade,
  name text not null,
  category text not null default 'Tortas y Pasteles',
  description text default '',
  steps_text text default '',
  tips_text text default '',
  photo_url text,
  yield_qty numeric not null default 1,
  yield_unit text not null default 'porciones',
  prep_minutes numeric not null default 45,
  bake_minutes numeric not null default 30,
  custom_margin_pct numeric,
  final_sale_price numeric,
  cached_sale_price numeric not null default 0,
  is_public_catalog boolean not null default true,
  is_public_recipe boolean not null default true,
  items_json jsonb not null default '[]'::jsonb,
  equipment_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pasteleria_rec_shop on public.pasteleria_recipes(shop_id);
alter table public.pasteleria_recipes enable row level security;

drop policy if exists "pasteleria_recipes_owner_all" on public.pasteleria_recipes;
create policy "pasteleria_recipes_owner_all"
  on public.pasteleria_recipes
  for all
  using (shop_id = public.get_my_pasteleria_shop_id())
  with check (shop_id = public.get_my_pasteleria_shop_id());

-- ----------------------------------------------------------------------------
-- 6. TABLA: pasteleria_quotes (Presupuestos y Pedidos de Clientes)
-- ----------------------------------------------------------------------------
create table if not exists public.pasteleria_quotes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.pasteleria_shops(id) on delete cascade,
  client_name text not null,
  client_phone text default '',
  event_date text default '',
  items_json jsonb not null default '[]'::jsonb,
  extra_decor numeric not null default 0,
  delivery_fee numeric not null default 0,
  discount numeric not null default 0,
  total_cost numeric not null default 0,
  total_price numeric not null default 0,
  deposit_pct numeric not null default 50,
  notes text default '',
  status text not null default 'PENDIENTE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pasteleria_quo_shop on public.pasteleria_quotes(shop_id);
alter table public.pasteleria_quotes enable row level security;

drop policy if exists "pasteleria_quotes_owner_all" on public.pasteleria_quotes;
create policy "pasteleria_quotes_owner_all"
  on public.pasteleria_quotes
  for all
  using (shop_id = public.get_my_pasteleria_shop_id())
  with check (shop_id = public.get_my_pasteleria_shop_id());

-- ----------------------------------------------------------------------------
-- 7. FUNCIONES RPC PÚBLICAS SEGURAS (Vitrina /b/:slug y Receta /r/:slug/:id)
--    ¡NUNCA exponen costos de compra, proveedores, gastos ni márgenes!
-- ----------------------------------------------------------------------------
create or replace function public.get_public_pasteleria_shop(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_shop record;
  v_catalog jsonb;
begin
  select id, name, slug, phone, instagram, city, logo_url as "logoUrl",
         business_type as "businessType", enlace_disponible as "enlaceDisponible",
         enlace_msg as "enlaceMsg"
    into v_shop
    from public.pasteleria_shops
   where slug = lower(trim(p_slug))
   limit 1;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'name', r.name,
    'category', r.category,
    'description', r.description,
    'photoUrl', r.photo_url,
    'yieldQty', r.yield_qty,
    'yieldUnit', r.yield_unit,
    'salePrice', coalesce(nullif(r.final_sale_price, 0), r.cached_sale_price),
    'unitPrice', case when r.yield_qty > 0 then round(coalesce(nullif(r.final_sale_price, 0), r.cached_sale_price) / r.yield_qty) else 0 end,
    'isPublicRecipe', r.is_public_recipe
  ) order by r.updated_at desc), '[]'::jsonb)
    into v_catalog
    from public.pasteleria_recipes r
   where r.shop_id = v_shop.id
     and r.is_public_catalog = true;

  return jsonb_build_object(
    'shop', to_jsonb(v_shop),
    'catalog', v_catalog
  );
end;
$$;

create or replace function public.get_public_pasteleria_recipe(p_slug text, p_recipe_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_shop record;
  v_rec record;
  v_ingredients jsonb;
begin
  select id, name, slug, phone, instagram, city, logo_url as "logoUrl"
    into v_shop
    from public.pasteleria_shops
   where slug = lower(trim(p_slug))
   limit 1;

  if not found then
    return null;
  end if;

  select *
    into v_rec
    from public.pasteleria_recipes
   where id = p_recipe_id
     and shop_id = v_shop.id
     and is_public_recipe = true
   limit 1;

  if not found then
    return null;
  end if;

  -- Extraemos solo nombre, cantidad, unidad y nota de los ingredientes (sin empaques ni precios)
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', coalesce(ing.name, item->>'ingredientName', 'Ingrediente'),
    'quantity', (item->>'quantity')::numeric,
    'unit', coalesce(item->>'unit', 'g'),
    'note', coalesce(item->>'note', '')
  )), '[]'::jsonb)
    into v_ingredients
    from jsonb_array_elements(v_rec.items_json) as item
    left join public.pasteleria_ingredients ing
      on ing.id::text = (item->>'ingredientId')
   where coalesce((item->>'isPackaging')::boolean, false) = false
     and coalesce(ing.category, '') <> 'empaque';

  return jsonb_build_object(
    'shop', to_jsonb(v_shop),
    'recipe', jsonb_build_object(
      'id', v_rec.id,
      'name', v_rec.name,
      'category', v_rec.category,
      'description', v_rec.description,
      'stepsText', v_rec.steps_text,
      'tipsText', v_rec.tips_text,
      'photoUrl', v_rec.photo_url,
      'yieldQty', v_rec.yield_qty,
      'yieldUnit', v_rec.yield_unit,
      'prepMinutes', v_rec.prep_minutes,
      'bakeMinutes', v_rec.bake_minutes,
      'salePrice', coalesce(nullif(v_rec.final_sale_price, 0), v_rec.cached_sale_price),
      'ingredients', v_ingredients
    )
  );
end;
$$;

grant execute on function public.get_public_pasteleria_shop(text) to anon, authenticated;
grant execute on function public.get_public_pasteleria_recipe(text, uuid) to anon, authenticated;
