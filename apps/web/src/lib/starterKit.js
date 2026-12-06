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
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const STARTER_INGREDIENTS = [
  { key: 'harina', name: 'Harina sin polvos (Saco / Paquete)', category: 'secos', purchase_qty: 1, purchase_unit: 'kg', base_unit: 'g', purchase_price: 1250, waste_pct: 2, stock_qty: 2000, supplier: 'Distribuidora / Súper' },
  { key: 'azucar', name: 'Azúcar granulada', category: 'secos', purchase_qty: 1, purchase_unit: 'kg', base_unit: 'g', purchase_price: 1350, waste_pct: 1, stock_qty: 1500, supplier: 'Supermercado' },
  { key: 'azucar_flor', name: 'Azúcar flor', category: 'secos', purchase_qty: 500, purchase_unit: 'g', base_unit: 'g', purchase_price: 1190, waste_pct: 2, stock_qty: 500, supplier: 'Repostero' },
  { key: 'polvos', name: 'Polvos de hornear', category: 'secos', purchase_qty: 100, purchase_unit: 'g', base_unit: 'g', purchase_price: 990, waste_pct: 0, stock_qty: 80, supplier: 'Supermercado' },
  { key: 'levadura', name: 'Levadura seca instantánea', category: 'panaderia', purchase_qty: 100, purchase_unit: 'g', base_unit: 'g', purchase_price: 1490, waste_pct: 0, stock_qty: 60, supplier: 'Distribuidora Panadera' },
  { key: 'sal', name: 'Sal fina', category: 'panaderia', purchase_qty: 1, purchase_unit: 'kg', base_unit: 'g', purchase_price: 650, waste_pct: 0, stock_qty: 900, supplier: 'Supermercado' },
  { key: 'huevos', name: 'Huevos primera (Bandeja 30)', category: 'lacteos_huevos', purchase_qty: 30, purchase_unit: 'un', base_unit: 'un', purchase_price: 6900, waste_pct: 0, stock_qty: 12, supplier: 'Avícola local' },
  { key: 'mantequilla', name: 'Mantequilla sin sal', category: 'lacteos_huevos', purchase_qty: 250, purchase_unit: 'g', base_unit: 'g', purchase_price: 2690, waste_pct: 2, stock_qty: 250, supplier: 'Supermercado' },
  { key: 'manteca', name: 'Manteca vegetal panadera', category: 'panaderia', purchase_qty: 1, purchase_unit: 'kg', base_unit: 'g', purchase_price: 3200, waste_pct: 1, stock_qty: 500, supplier: 'Distribuidora Panadera' },
  { key: 'crema', name: 'Crema para batir (35% MG)', category: 'lacteos_huevos', purchase_qty: 1, purchase_unit: 'l', base_unit: 'ml', purchase_price: 4490, waste_pct: 3, stock_qty: 1000, supplier: 'Distribuidora Repostera' },
  { key: 'manjar', name: 'Manjar repostero', category: 'frutas_rellenos', purchase_qty: 1, purchase_unit: 'kg', base_unit: 'g', purchase_price: 3990, waste_pct: 3, stock_qty: 1000, supplier: 'Distribuidora Repostera' },
  { key: 'leche_cond', name: 'Leche condensada (Tarro 395g)', category: 'lacteos_huevos', purchase_qty: 395, purchase_unit: 'g', base_unit: 'g', purchase_price: 1890, waste_pct: 2, stock_qty: 395, supplier: 'Supermercado' },
  { key: 'leche_evap', name: 'Leche evaporada (Tarro 400ml)', category: 'lacteos_huevos', purchase_qty: 400, purchase_unit: 'ml', base_unit: 'ml', purchase_price: 1790, waste_pct: 1, stock_qty: 400, supplier: 'Supermercado' },
  { key: 'limon', name: 'Jugo de limón natural', category: 'frutas_rellenos', purchase_qty: 1000, purchase_unit: 'ml', base_unit: 'ml', purchase_price: 2400, waste_pct: 5, stock_qty: 250, supplier: 'Feria libre' },
  { key: 'vainilla', name: 'Esencia de vainilla', category: 'otros', purchase_qty: 250, purchase_unit: 'ml', base_unit: 'ml', purchase_price: 2290, waste_pct: 0, stock_qty: 200, supplier: 'Repostero' },
  { key: 'caja_torta', name: 'Caja pastelera alta con ventana', category: 'empaque', purchase_qty: 10, purchase_unit: 'un', base_unit: 'un', purchase_price: 11900, waste_pct: 0, stock_qty: 4, supplier: 'Envases & Cajas' },
  { key: 'disco_dorado', name: 'Bandeja / Disco dorado rígido 26cm', category: 'empaque', purchase_qty: 10, purchase_unit: 'un', base_unit: 'un', purchase_price: 6500, waste_pct: 0, stock_qty: 5, supplier: 'Envases & Cajas' },
  { key: 'bolsa_kraft', name: 'Bolsa papel Kraft panadería + etiqueta', category: 'empaque', purchase_qty: 50, purchase_unit: 'un', base_unit: 'un', purchase_price: 6900, waste_pct: 0, stock_qty: 30, supplier: 'Envases & Cajas' },
]

export const STARTER_EQUIPMENT = [
  { key: 'horno_elec', name: 'Horno Eléctrico Convector', energy_type: 'electricidad', power_kw: 2.2, gas_grams_per_hour: 0, purchase_price: 240000, useful_life_hours: 3500, extra_cost_per_hour: 50 },
  { key: 'horno_gas', name: 'Horno Semi-Industrial a Gas', energy_type: 'gas', power_kw: 0, gas_grams_per_hour: 280, purchase_price: 320000, useful_life_hours: 4500, extra_cost_per_hour: 60 },
  { key: 'batidora', name: 'Batidora Planetaria / Pedestal', energy_type: 'electricidad', power_kw: 0.6, gas_grams_per_hour: 0, purchase_price: 169000, useful_life_hours: 2500, extra_cost_per_hour: 30 },
  { key: 'amasadora', name: 'Amasadora / Sobadora', energy_type: 'electricidad', power_kw: 0.9, gas_grams_per_hour: 0, purchase_price: 290000, useful_life_hours: 4000, extra_cost_per_hour: 40 },
  { key: 'refri', name: 'Refrigerador / Frío Repostería', energy_type: 'electricidad', power_kw: 0.18, gas_grams_per_hour: 0, purchase_price: 350000, useful_life_hours: 12000, extra_cost_per_hour: 0 },
]

export const STARTER_EXPENSES = [
  { nombre: 'Luz base del hogar/taller (proporción negocio)', categoria: 'luz', monto: 22000 },
  { nombre: 'Agua potable y limpieza', categoria: 'agua', monto: 12000 },
  { nombre: 'Gas básico cocina / agua caliente', categoria: 'gas', monto: 15000 },
  { nombre: 'Internet y Plan Celular / WhatsApp Ventas', categoria: 'internet', monto: 14990 },
  { nombre: 'Detergentes, cloro, esponjas y sanitización', categoria: 'otros', monto: 10000 },
]

export function buildStarterRecipes(ingIdByKey, eqIdByKey) {
  return [
    {
      name: 'Torta Tres Leches Casera con Manjar',
      category: 'Tortas y Pasteles',
      description: 'Bizcocho esponjoso de vainilla remojado en mezcla clásica de tres leches, relleno con manjar artesanal y cubierto con crema chantilly.',
      steps_text: '1. Batir 6 huevos con el azúcar durante 8-10 minutos a velocidad alta hasta punto letra.\n2. Incorporar la harina tamizada y esencia de vainilla con movimientos envolventes suaves.\n3. Hornear a 175°C por 35 minutos en molde de 22 cm.\n4. Mezclar leche condensada, leche evaporada y crema; pinchar el bizcocho tibio y bañar por capas intercalando manjar.\n5. Refrigerar mínimo 6 horas y decorar.',
      tips_text: 'Dejar reposar toda la noche en frío intensifica la humedad y firmeza de los cortes.',
      photo_url: makeIllustrationDataUrl('Torta Tres Leches', 'Receta Artesanal · 15 Porciones', '🎂', '#D97706', '#92400E'),
      yield_qty: 15,
      yield_unit: 'porciones',
      prep_minutes: 65,
      bake_minutes: 35,
      custom_margin_pct: 52,
      cached_sale_price: 36500,
      items_json: [
        { ingredientId: ingIdByKey.huevos, quantity: 6, unit: 'un', note: 'A temperatura ambiente', isPackaging: false },
        { ingredientId: ingIdByKey.azucar, quantity: 200, unit: 'g', note: 'Para bizcocho', isPackaging: false },
        { ingredientId: ingIdByKey.harina, quantity: 200, unit: 'g', note: 'Tamizada 2 veces', isPackaging: false },
        { ingredientId: ingIdByKey.vainilla, quantity: 10, unit: 'ml', note: '', isPackaging: false },
        { ingredientId: ingIdByKey.leche_cond, quantity: 395, unit: 'g', note: '1 tarro completo', isPackaging: false },
        { ingredientId: ingIdByKey.leche_evap, quantity: 400, unit: 'ml', note: '1 tarro completo', isPackaging: false },
        { ingredientId: ingIdByKey.crema, quantity: 500, unit: 'ml', note: 'Mitad remojo, mitad decoración', isPackaging: false },
        { ingredientId: ingIdByKey.manjar, quantity: 400, unit: 'g', note: 'Capa central generosa', isPackaging: false },
        { ingredientId: ingIdByKey.disco_dorado, quantity: 1, unit: 'un', note: 'Base presentación', isPackaging: true },
        { ingredientId: ingIdByKey.caja_torta, quantity: 1, unit: 'un', note: 'Caja alta transporte', isPackaging: true },
      ],
      equipment_json: [
        { equipmentId: eqIdByKey.batidora, minutesUsed: 20 },
        { equipmentId: eqIdByKey.horno_elec, minutesUsed: 35 },
        { equipmentId: eqIdByKey.refri, minutesUsed: 360 },
      ],
    },
    {
      name: 'Pie de Limón Clásico con Merengue Italiano',
      category: 'Tartas, Pies y Kuchen',
      description: 'Masa sablée crocante de mantequilla rellena con crema ácida de limón natural y coronada con merengue italiano flameado.',
      steps_text: '1. Arenar la harina, azúcar flor y mantequilla fría hasta formar migas; unir con 1 yema y hornear base 15 min a 180°C.\n2. Mezclar la leche condensada con el jugo de limón recién exprimido y 3 yemas; verter sobre la masa precocida y hornear 10 min.\n3. Preparar almíbar a 118°C y verter en hilo sobre las 4 claras batidas hasta enfriar.\n4. Decorar con manga rizada y dorar suavemente.',
      tips_text: 'Usar limones sutiles o amarillos jugosos recién exprimidos marca toda la diferencia.',
      photo_url: makeIllustrationDataUrl('Pie de Limón', 'Masa Mantequilla & Merengue Italiano', '🍋', '#EAB308', '#CA8A04'),
      yield_qty: 10,
      yield_unit: 'porciones',
      prep_minutes: 50,
      bake_minutes: 25,
      custom_margin_pct: 50,
      cached_sale_price: 25500,
      items_json: [
        { ingredientId: ingIdByKey.harina, quantity: 250, unit: 'g', note: 'Masa base', isPackaging: false },
        { ingredientId: ingIdByKey.mantequilla, quantity: 125, unit: 'g', note: 'Fría en cubos', isPackaging: false },
        { ingredientId: ingIdByKey.azucar_flor, quantity: 80, unit: 'g', note: 'Para la masa', isPackaging: false },
        { ingredientId: ingIdByKey.huevos, quantity: 4, unit: 'un', note: 'Separar claras y yemas', isPackaging: false },
        { ingredientId: ingIdByKey.leche_cond, quantity: 790, unit: 'g', note: '2 tarros para relleno alto', isPackaging: false },
        { ingredientId: ingIdByKey.limon, quantity: 200, unit: 'ml', note: 'Recién exprimido', isPackaging: false },
        { ingredientId: ingIdByKey.azucar, quantity: 240, unit: 'g', note: 'Almíbar merengue', isPackaging: false },
        { ingredientId: ingIdByKey.disco_dorado, quantity: 1, unit: 'un', note: '', isPackaging: true },
        { ingredientId: ingIdByKey.caja_torta, quantity: 1, unit: 'un', note: '', isPackaging: true },
      ],
      equipment_json: [
        { equipmentId: eqIdByKey.batidora, minutesUsed: 18 },
        { equipmentId: eqIdByKey.horno_elec, minutesUsed: 25 },
      ],
    },
    {
      name: 'Pan Amasado / Hallullas Caseras (Tanda 24 un)',
      category: 'Panadería Tradicional',
      description: 'Pan amasado tradicional chileno dorado y suavecito, ideal para venta diaria caliente por docena o media docena.',
      steps_text: '1. Activar la levadura con agua tibia y una pizca de azúcar por 8 minutos.\n2. Mezclar la harina con la sal, incorporar la manteca derretida tibia y la levadura activada.\n3. Amasar durante 12 minutos hasta obtener una masa lisa y elástica.\n4. Dividir en bollos de 95 g, ovillar, aplanar ligeramente, pinchar con tenedor y leudar 35 minutos.\n5. Hornear a 200°C por 18-20 minutos.',
      tips_text: 'Pincelar con dora (huevo batido con leche) antes de entrar al horno para brillo de panadería.',
      photo_url: makeIllustrationDataUrl('Pan Amasado Casero', 'Recién Salido del Horno · 24 Unidades', '🥐', '#B45309', '#78350F'),
      yield_qty: 24,
      yield_unit: 'unidades',
      prep_minutes: 40,
      bake_minutes: 20,
      custom_margin_pct: 48,
      cached_sale_price: 13500,
      items_json: [
        { ingredientId: ingIdByKey.harina, quantity: 1500, unit: 'g', note: 'Harina panadera', isPackaging: false },
        { ingredientId: ingIdByKey.manteca, quantity: 180, unit: 'g', note: 'Tibia blanda', isPackaging: false },
        { ingredientId: ingIdByKey.levadura, quantity: 20, unit: 'g', note: 'Seca instantánea', isPackaging: false },
        { ingredientId: ingIdByKey.sal, quantity: 30, unit: 'g', note: 'Disuelta en agua tibia', isPackaging: false },
        { ingredientId: ingIdByKey.azucar, quantity: 15, unit: 'g', note: 'Activar levadura', isPackaging: false },
        { ingredientId: ingIdByKey.huevos, quantity: 1, unit: 'un', note: 'Dora brillante', isPackaging: false },
        { ingredientId: ingIdByKey.bolsa_kraft, quantity: 4, unit: 'un', note: '4 bolsas de media docena', isPackaging: true },
      ],
      equipment_json: [
        { equipmentId: eqIdByKey.amasadora, minutesUsed: 12 },
        { equipmentId: eqIdByKey.horno_gas, minutesUsed: 20 },
      ],
    },
  ]
}
