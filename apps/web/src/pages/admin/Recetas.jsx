import { useEffect, useState } from 'react'
import { useSearchParams, useOutletContext } from 'react-router-dom'
import { apiGet, apiPost, apiPatch, apiDelete } from '../../lib/api'
import { clp, compressImageFile, RECIPE_CATEGORIES } from '../../lib/format'
import { renderInstagramRecipeCard, shareOrDownloadImage, buildWhatsAppRecipeMessage } from '../../lib/shareCard'

export default function Recetas() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { shop, enlace } = useOutletContext()

  const [recipes, setRecipes] = useState([])
  const [ingredients, setIngredients] = useState([])
  const [equipment, setEquipment] = useState([])
  const [search, setSearch] = useState('')

  // Vista activa: 'list' | 'detail' | 'editor'
  const [mode, setMode] = useState('list')
  const [selectedRecipe, setSelectedRecipe] = useState(null)
  const [scaleFactor, setScaleFactor] = useState(1)
  const [shareModalRecipe, setShareModalRecipe] = useState(null)

  // Estado del formulario editor
  const emptyForm = {
    id: null,
    name: '',
    category: RECIPE_CATEGORIES[0],
    description: '',
    stepsText: '',
    tipsText: '',
    photoUrl: '',
    yieldQty: 12,
    yieldUnit: 'porciones',
    prepMinutes: 45,
    bakeMinutes: 30,
    customMarginPct: 50,
    finalSalePrice: '',
    isPublicCatalog: true,
    isPublicRecipe: true,
    items: [],
    equipmentUsages: [],
  }
  const [form, setForm] = useState(emptyForm)

  // Agregar insumo nuevo rápido sin salir de la receta
  const [showQuickIng, setShowQuickIng] = useState(false)
  const [quickIng, setQuickIng] = useState({ name: '', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: '' })

  async function loadAll() {
    const [rRec, rIng, rEq] = await Promise.all([
      apiGet('/api/recipes'),
      apiGet('/api/ingredients'),
      apiGet('/api/equipment'),
    ])
    const recList = rRec.recipes || []
    setRecipes(recList)
    setIngredients(rIng.ingredients || [])
    setEquipment(rEq.equipment || [])
    return recList
  }

  useEffect(() => {
    loadAll().then((list) => {
      if (searchParams.get('new') === '1') {
        startNewRecipe()
      } else if (searchParams.get('open')) {
        const found = list.find((r) => r.id === searchParams.get('open'))
        if (found) openDetail(found)
      }
    })
  }, [])

  useEffect(() => {
    const onSync = () => { if (mode === 'list') loadAll() }
    window.addEventListener('pasteleria:cloud-sync', onSync)
    return () => window.removeEventListener('pasteleria:cloud-sync', onSync)
  }, [mode])

  function startNewRecipe() {
    setForm({
      ...emptyForm,
      customMarginPct: shop?.defaultMarginPct || 50,
    })
    setMode('editor')
  }

  function startEditRecipe(rec) {
    setForm({
      id: rec.id,
      name: rec.name,
      category: rec.category || RECIPE_CATEGORIES[0],
      description: rec.description || '',
      stepsText: rec.stepsText || '',
      tipsText: rec.tipsText || '',
      photoUrl: rec.photoUrl || '',
      yieldQty: rec.yieldQty,
      yieldUnit: rec.yieldUnit || 'porciones',
      prepMinutes: rec.prepMinutes || 30,
      bakeMinutes: rec.bakeMinutes || 25,
      customMarginPct: rec.customMarginPct ?? shop?.defaultMarginPct ?? 50,
      finalSalePrice: rec.finalSalePrice || '',
      isPublicCatalog: Boolean(rec.isPublicCatalog),
      isPublicRecipe: Boolean(rec.isPublicRecipe),
      items: (rec.items || []).map((i) => ({
        ingredientId: i.ingredientId,
        quantity: i.quantity,
        unit: i.unit,
        note: i.note || '',
        isPackaging: Boolean(i.isPackaging),
      })),
      equipmentUsages: (rec.equipmentUsages || []).map((u) => ({
        equipmentId: u.equipmentId,
        minutesUsed: u.minutesUsed,
      })),
    })
    setMode('editor')
  }

  async function openDetail(rec, factor = 1) {
    const res = await apiGet(`/api/recipes/${rec.id}?scale=${factor}`)
    setSelectedRecipe(res.recipe)
    setScaleFactor(factor)
    setMode('detail')
  }

  async function handleScaleChange(newFactor) {
    if (!selectedRecipe) return
    const clean = Math.max(0.1, +Number(newFactor).toFixed(2))
    setScaleFactor(clean)
    const res = await apiGet(`/api/recipes/${selectedRecipe.id}?scale=${clean}`)
    setSelectedRecipe(res.recipe)
  }

  async function saveScaledVariant() {
    if (!selectedRecipe) return
    const suggestedName = `${selectedRecipe.name} (${selectedRecipe.costing.scaledYieldQty} ${selectedRecipe.yieldUnit})`
    const newName = prompt('Nombre para guardar esta versión ajustada:', suggestedName)
    if (!newName) return
    const res = await apiPost(`/api/recipes/${selectedRecipe.id}/duplicate`, {
      scaleFactor,
      newName,
    })
    await loadAll()
    openDetail(res.recipe, 1)
    alert('✅ Receta ajustada guardada en tu recetario.')
  }

  async function applySuggestedPrice(price) {
    if (!selectedRecipe) return
    await apiPatch(`/api/recipes/${selectedRecipe.id}`, { finalSalePrice: Math.round(price / scaleFactor) })
    await loadAll()
    await handleScaleChange(scaleFactor)
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const dataUrl = await compressImageFile(file, 900, 0.82)
    setForm((f) => ({ ...f, photoUrl: dataUrl }))
  }

  function addIngredientRow(isPack = false) {
    const pool = ingredients.filter((i) => (isPack ? i.category === 'empaque' : i.category !== 'empaque'))
    const first = pool[0] || ingredients[0]
    if (!first) {
      setShowQuickIng(true)
      return
    }
    setForm((f) => ({
      ...f,
      items: [
        ...f.items,
        {
          ingredientId: first.id,
          quantity: first.baseUnit === 'un' ? 1 : 200,
          unit: first.baseUnit,
          note: '',
          isPackaging: isPack || first.category === 'empaque',
        },
      ],
    }))
  }

  function addEquipmentRow() {
    if (equipment.length === 0) {
      alert('Primero registra al menos un horno o batidora en la pestaña Costos > Maquinaria.')
      return
    }
    setForm((f) => ({
      ...f,
      equipmentUsages: [...f.equipmentUsages, { equipmentId: equipment[0].id, minutesUsed: 30 }],
    }))
  }

  async function createQuickIngredient() {
    if (!quickIng.name || !quickIng.purchasePrice) return
    const res = await apiPost('/api/ingredients', {
      ...quickIng,
      category: 'secos',
    })
    const created = res.ingredient
    setIngredients((prev) => [...prev, created])
    setForm((f) => ({
      ...f,
      items: [...f.items, { ingredientId: created.id, quantity: created.baseUnit === 'un' ? 1 : 100, unit: created.baseUnit, note: '', isPackaging: false }],
    }))
    setQuickIng({ name: '', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: '' })
    setShowQuickIng(false)
  }

  async function saveRecipeForm(e) {
    e.preventDefault()
    const payload = {
      ...form,
      finalSalePrice: form.finalSalePrice === '' ? null : Number(form.finalSalePrice),
      customMarginPct: Number(form.customMarginPct) || 50,
    }
    let saved
    if (form.id) {
      const res = await apiPatch(`/api/recipes/${form.id}`, payload)
      saved = res.recipe
    } else {
      const res = await apiPost('/api/recipes', payload)
      saved = res.recipe
    }
    await loadAll()
    setSearchParams({})
    openDetail(saved, 1)
  }

  async function deleteRecipe(id) {
    if (!confirm('¿Seguro que deseas eliminar esta receta?')) return
    await apiDelete(`/api/recipes/${id}`)
    await loadAll()
    setMode('list')
  }

  const filtered = recipes.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()) || r.category.toLowerCase().includes(search.toLowerCase()))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* ─── MODO 1: LISTADO DE RECETAS ─── */}
      {mode === 'list' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800 }}>🧁 Mi Recetario y Calculadora de Precios</h1>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Toca cualquier receta para ajustar tandas/porciones, revisar propuestas de venta o compartir en redes.
              </p>
            </div>
            <button className="btn-primary" onClick={startNewRecipe}>
              ➕ Crear Nueva Receta
            </button>
          </div>

          <input
            placeholder="🔍 Buscar por nombre (Ej: Tres Leches, Pie, Pan Amasado)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ background: 'var(--card)' }}
          />

          <div className="grid-2">
            {filtered.map((r) => (
              <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 15 }}>
                <div style={{ display: 'flex', gap: 12, cursor: 'pointer' }} onClick={() => openDetail(r, 1)}>
                  {r.photoUrl ? (
                    <img src={r.photoUrl} alt={r.name} style={{ width: 82, height: 82, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: 82, height: 82, borderRadius: 14, background: 'var(--accent-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, flexShrink: 0 }}>🧁</div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="badge badge-accent">{r.category}</span>
                    <h3 style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{r.name}</h3>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      Rinde <strong>{r.yieldQty} {r.yieldUnit}</strong> · Costo total: <strong>{clp(r.costing.breakdown.totalCost)}</strong>
                    </div>
                  </div>
                </div>

                <div style={{
                  background: 'var(--card-2)', borderRadius: 11, padding: '9px 12px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)',
                }}>
                  <div>
                    <div style={{ fontSize: 10.5, color: 'var(--muted)', fontWeight: 800 }}>PRECIO VENTA ACTIVO</div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--accent)' }}>
                      {clp(r.costing.pricing.activeSalePrice)}
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)', marginLeft: 6 }}>
                        ({clp(r.costing.pricing.activeUnitPrice)} / {r.yieldUnit.replace(/es$|s$/, '')})
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="badge badge-green">Margen {r.costing.pricing.realMarginPct}%</span>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                      Queda en casa: <strong>{clp(r.costing.pricing.totalHomeIncome)}</strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                  <button className="btn-primary" style={{ flex: 1, padding: '9px 12px', fontSize: 12.5 }} onClick={() => openDetail(r, 1)}>
                    ⚖️ Ver / Ajustar Costos
                  </button>
                  <button className="btn-secondary" style={{ padding: '9px 12px', fontSize: 12.5 }} onClick={() => setShareModalRecipe(r)}>
                    📸 Compartir IG / WA
                  </button>
                  <button className="btn-secondary" style={{ padding: '9px 10px' }} onClick={() => startEditRecipe(r)} title="Editar">
                    ✏️
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ─── MODO 2: DETALLE, ESCANDALLO, PROPUESTA DE VENTA Y AJUSTADOR DE TANDAS ─── */}
      {mode === 'detail' && selectedRecipe && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn-secondary" onClick={() => { setMode('list'); setSearchParams({}) }}>
              ← Volver a Recetas
            </button>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn-secondary" onClick={() => startEditRecipe(selectedRecipe)}>✏️ Editar Receta</button>
              <button className="btn-primary" onClick={() => setShareModalRecipe(selectedRecipe)}>
                📸 Compartir en IG / WhatsApp / Enlace
              </button>
            </div>
          </div>

          {/* CABECERA + ESCALADOR INSTANTÁNEO */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              {selectedRecipe.photoUrl && (
                <img src={selectedRecipe.photoUrl} alt={selectedRecipe.name} style={{ width: 110, height: 110, borderRadius: 16, objectFit: 'cover' }} />
              )}
              <div style={{ flex: 1, minWidth: 220 }}>
                <span className="badge badge-accent">{selectedRecipe.category}</span>
                <h1 style={{ fontSize: 23, fontWeight: 800, marginTop: 4 }}>{selectedRecipe.name}</h1>
                {selectedRecipe.description && <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>{selectedRecipe.description}</p>}
              </div>
            </div>

            {/* BARRA AJUSTADORA DE PORCIONES / TANDAS */}
            <div style={{
              background: 'var(--accent-subtle)', border: '1.5px solid var(--border-strong)',
              borderRadius: 14, padding: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)' }}>⚖️ AJUSTAR RECETA AL INSTANTE (ESCALADOR)</div>
                <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 2 }}>
                  Receta original: <strong>{selectedRecipe.yieldQty} {selectedRecipe.yieldUnit}</strong> → Viendo ahora para: <strong>{selectedRecipe.costing.scaledYieldQty} {selectedRecipe.yieldUnit}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {[0.5, 1, 1.5, 2, 3].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleScaleChange(f)}
                    style={{
                      padding: '7px 11px', borderRadius: 9, fontWeight: 800, fontSize: 12.5,
                      border: scaleFactor === f ? '2px solid var(--accent)' : '1px solid var(--border)',
                      background: scaleFactor === f ? 'var(--accent)' : 'var(--card)',
                      color: scaleFactor === f ? 'var(--btn-text)' : 'var(--text)',
                    }}
                  >
                    {f}×
                  </button>
                ))}
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Quiero hacer:</span>
                  <input
                    type="number"
                    value={selectedRecipe.costing.scaledYieldQty}
                    onChange={(e) => {
                      const desired = Number(e.target.value)
                      if (desired > 0) handleScaleChange(desired / selectedRecipe.yieldQty)
                    }}
                    style={{ width: 78, padding: '7px 9px', background: 'var(--card)' }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{selectedRecipe.yieldUnit}</span>
                </div>

                {scaleFactor !== 1 && (
                  <button type="button" className="btn-secondary" style={{ fontSize: 12 }} onClick={saveScaledVariant}>
                    💾 Guardar este tamaño
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 3 PROPUESTAS INTELIGENTES DE PRECIO DE VENTA */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 800 }}>💰 Propuesta Inteligente de Precio de Venta</h2>
              <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Toca cualquiera de las 3 propuestas para fijarla como tu precio oficial. Incluye insumos, empaque, horno/luz, servicios básicos y tu sueldo.
              </p>
            </div>

            <div className="grid-3">
              {[
                {
                  label: 'Mayorista / Negocios',
                  price: selectedRecipe.costing.pricing.wholesalePrice,
                  unit: selectedRecipe.costing.pricing.wholesaleUnitPrice,
                  desc: `Margen ${shop?.wholesaleMarginPct || 32}% · Ideal cafeterías`,
                  highlight: false,
                },
                {
                  label: '⭐ Precio Ideal Sugerido',
                  price: selectedRecipe.costing.pricing.suggestedPrice,
                  unit: selectedRecipe.costing.pricing.suggestedUnitPrice,
                  desc: `Margen ${selectedRecipe.costing.pricing.targetMarginPct}% · Equilibrio perfecto`,
                  highlight: true,
                },
                {
                  label: 'Premium / Alta Decoración',
                  price: selectedRecipe.costing.pricing.premiumPrice,
                  unit: selectedRecipe.costing.pricing.premiumUnitPrice,
                  desc: `Margen ${shop?.premiumMarginPct || 65}% · Diseño personalizado`,
                  highlight: false,
                },
              ].map((opt, idx) => {
                const isSelected = Math.abs(selectedRecipe.costing.pricing.activeSalePrice - opt.price) < 50
                return (
                  <div
                    key={idx}
                    onClick={() => applySuggestedPrice(opt.price)}
                    style={{
                      padding: 15, borderRadius: 14, cursor: 'pointer',
                      background: opt.highlight ? 'var(--accent-subtle)' : 'var(--card-2)',
                      border: isSelected ? '2.5px solid var(--accent)' : '1px solid var(--border)',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 800, color: opt.highlight ? 'var(--accent)' : 'var(--muted)' }}>{opt.label}</div>
                    <div style={{ fontSize: 25, fontWeight: 900, marginTop: 4 }}>{clp(opt.price)}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginTop: 2 }}>
                      {clp(opt.unit)} por {selectedRecipe.yieldUnit.replace(/es$|s$/, '')}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>{opt.desc}</div>
                  </div>
                )
              })}
            </div>

            {/* RESUMEN BOLSILLO REAL */}
            <div style={{
              background: 'var(--green-subtle)', borderRadius: 12, padding: '12px 15px',
              display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10,
            }}>
              <div style={{ fontSize: 13 }}>
                Vendiendo a <strong>{clp(selectedRecipe.costing.pricing.activeSalePrice)}</strong>: recuperas <strong>{clp(selectedRecipe.costing.breakdown.totalCost - selectedRecipe.costing.breakdown.laborCost)}</strong> de gastos, te pagas <strong>{clp(selectedRecipe.costing.breakdown.laborCost)}</strong> por tu mano de obra y tu negocio gana <strong>{clp(selectedRecipe.costing.pricing.netProfitBusiness)}</strong> extra.
              </div>
              <div style={{ fontWeight: 900, fontSize: 15, color: 'var(--green)' }}>
                Total para tu hogar: {clp(selectedRecipe.costing.pricing.totalHomeIncome)}
              </div>
            </div>
          </div>

          {/* DESGLOSE COMPLETO DE MATERIALES, MAQUINARIA Y PASO A PASO */}
          <div className="grid-2">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>🥣 Materiales y Costo Exacto</h3>
              {selectedRecipe.costing.items.map((it) => (
                <div key={it.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '8px 10px', borderRadius: 9, background: 'var(--card-2)', fontSize: 13,
                }}>
                  <div>
                    <strong>{it.scaledQuantity} {it.unit}</strong> · {it.ingredientName}
                    {it.isPackaging && <span className="badge badge-accent" style={{ marginLeft: 6 }}>Empaque</span>}
                    {it.note && <div style={{ fontSize: 11, color: 'var(--muted)' }}>{it.note}</div>}
                  </div>
                  <strong>{clp(it.lineCost)}</strong>
                </div>
              ))}

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ingredientes de receta:</span>
                  <strong>{clp(selectedRecipe.costing.breakdown.materialsCost)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Cajas, bandejas y envases:</span>
                  <strong>{clp(selectedRecipe.costing.breakdown.packagingCost)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Maquinaria (horno/batidora/frío + luz/gas):</span>
                  <strong>{clp(selectedRecipe.costing.breakdown.equipmentCost)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Servicios básicos taller ({selectedRecipe.costing.breakdown.scaledPrepMinutes} min):</span>
                  <strong>{clp(selectedRecipe.costing.breakdown.fixedOverheadCost)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tu mano de obra ({selectedRecipe.costing.breakdown.scaledPrepMinutes} min):</span>
                  <strong>{clp(selectedRecipe.costing.breakdown.laborCost)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, paddingTop: 6, borderTop: '1px dashed var(--border)' }}>
                  <strong>COSTO REAL TOTAL:</strong>
                  <strong style={{ color: 'var(--accent)' }}>{clp(selectedRecipe.costing.breakdown.totalCost)}</strong>
                </div>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>👩‍🍳 Forma de Hacer (Paso a Paso)</h3>
              <p style={{ fontSize: 13.5, whiteSpace: 'pre-line', lineHeight: 1.6, color: 'var(--text)' }}>
                {selectedRecipe.stepsText || 'Aún no has escrito los pasos de preparación.'}
              </p>
              {selectedRecipe.tipsText && (
                <div style={{ background: 'var(--accent-subtle)', padding: 12, borderRadius: 11, fontSize: 13 }}>
                  💡 <strong>Secreto de taller:</strong> {selectedRecipe.tipsText}
                </div>
              )}

              {selectedRecipe.costing.equipment.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  <div className="field-label">Equipos usados en esta receta</div>
                  {selectedRecipe.costing.equipment.map((eq) => (
                    <div key={eq.id} style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 3 }}>
                      🔌 {eq.equipmentName}: {eq.scaledMinutes} min ({clp(eq.lineCost)})
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 'auto', paddingTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" style={{ color: 'var(--red)', fontSize: 12 }} onClick={() => deleteRecipe(selectedRecipe.id)}>
                  🗑️ Eliminar receta
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODO 3: EDITOR COMPLETO DE RECETA ─── */}
      {mode === 'editor' && (
        <form onSubmit={saveRecipeForm} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1 style={{ fontSize: 21, fontWeight: 800 }}>
              {form.id ? `✏️ Editar Receta: ${form.name}` : '🧁 Nueva Receta y Escandallo'}
            </h1>
            <button type="button" className="btn-secondary" onClick={() => setMode('list')}>Cancelar</button>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              {form.photoUrl ? (
                <img src={form.photoUrl} alt="Foto" style={{ width: 92, height: 92, borderRadius: 14, objectFit: 'cover' }} />
              ) : (
                <div style={{ width: 92, height: 92, borderRadius: 14, background: 'var(--card-2)', border: '2px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>📷</div>
              )}
              <div>
                <label className="btn-secondary" style={{ cursor: 'pointer' }}>
                  📸 Subir o Tomar Foto del Producto
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
                </label>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 5 }}>
                  Esta foto se usará para tu afiche de Instagram, WhatsApp y Red Social Enlace.
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="field-label">Nombre del producto / receta</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej: Torta Hojarasca Manjar Frambuesa" required />
              </div>
              <div>
                <label className="field-label">Categoría</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {RECIPE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div className="grid-4">
              <div>
                <label className="field-label">Cuánto rinde</label>
                <input type="number" step="0.5" value={form.yieldQty} onChange={(e) => setForm({ ...form, yieldQty: e.target.value })} required />
              </div>
              <div>
                <label className="field-label">Unidad rendimiento</label>
                <select value={form.yieldUnit} onChange={(e) => setForm({ ...form, yieldUnit: e.target.value })}>
                  <option value="porciones">Porciones</option>
                  <option value="unidades">Unidades</option>
                  <option value="kg">Kilos (kg)</option>
                  <option value="docenas">Docenas</option>
                </select>
              </div>
              <div>
                <label className="field-label">Minutos de tu trabajo</label>
                <input type="number" value={form.prepMinutes} onChange={(e) => setForm({ ...form, prepMinutes: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Minutos de horneado</label>
                <input type="number" value={form.bakeMinutes} onChange={(e) => setForm({ ...form, bakeMinutes: e.target.value })} />
              </div>
            </div>
          </div>

          {/* INGREDIENTES Y EMPAQUES */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>🥣 Materiales de la Receta y Empaque</h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '7px 12px' }} onClick={() => addIngredientRow(false)}>
                  + Ingrediente
                </button>
                <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '7px 12px' }} onClick={() => addIngredientRow(true)}>
                  + Caja / Envase
                </button>
                <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '7px 12px' }} onClick={() => setShowQuickIng(!showQuickIng)}>
                  ✨ Nuevo insumo rápido
                </button>
              </div>
            </div>

            {showQuickIng && (
              <div style={{ background: 'var(--accent-subtle)', padding: 12, borderRadius: 11, display: 'grid', gridTemplateColumns: '1.4fr 0.7fr 0.7fr 0.9fr auto', gap: 6 }}>
                <input placeholder="Nombre insumo" value={quickIng.name} onChange={(e) => setQuickIng({ ...quickIng, name: e.target.value })} />
                <input type="number" placeholder="Cant." value={quickIng.purchaseQty} onChange={(e) => setQuickIng({ ...quickIng, purchaseQty: e.target.value })} />
                <select value={quickIng.purchaseUnit} onChange={(e) => setQuickIng({ ...quickIng, purchaseUnit: e.target.value })}>
                  <option value="kg">kg</option><option value="g">g</option><option value="l">L</option><option value="ml">ml</option><option value="un">un</option>
                </select>
                <input type="number" placeholder="$ Precio" value={quickIng.purchasePrice} onChange={(e) => setQuickIng({ ...quickIng, purchasePrice: e.target.value })} />
                <button type="button" className="btn-primary" onClick={createQuickIngredient}>Crear</button>
              </div>
            )}

            {form.items.map((row, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.7fr 0.7fr 1fr auto', gap: 6, alignItems: 'center' }}>
                <select
                  value={row.ingredientId}
                  onChange={(e) => {
                    const chosen = ingredients.find((i) => i.id === e.target.value)
                    const next = [...form.items]
                    next[idx] = { ...row, ingredientId: e.target.value, unit: chosen?.baseUnit || row.unit, isPackaging: chosen?.category === 'empaque' }
                    setForm({ ...form, items: next })
                  }}
                >
                  {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                <input
                  type="number" step="0.1"
                  value={row.quantity}
                  onChange={(e) => {
                    const next = [...form.items]
                    next[idx] = { ...row, quantity: e.target.value }
                    setForm({ ...form, items: next })
                  }}
                />
                <select
                  value={row.unit}
                  onChange={(e) => {
                    const next = [...form.items]
                    next[idx] = { ...row, unit: e.target.value }
                    setForm({ ...form, items: next })
                  }}
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="l">L</option>
                  <option value="un">un</option>
                </select>
                <input
                  placeholder="Nota (ej: fría)"
                  value={row.note}
                  onChange={(e) => {
                    const next = [...form.items]
                    next[idx] = { ...row, note: e.target.value }
                    setForm({ ...form, items: next })
                  }}
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                  style={{ border: 'none', background: 'none', color: 'var(--red)', fontSize: 16, padding: '0 6px' }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* MAQUINARIA USADA */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>🔌 Uso de Horno, Batidora o Frío</h2>
              <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: '7px 12px' }} onClick={addEquipmentRow}>
                + Agregar Máquina
              </button>
            </div>
            {form.equipmentUsages.map((u, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 130px auto', gap: 8, alignItems: 'center' }}>
                <select
                  value={u.equipmentId}
                  onChange={(e) => {
                    const next = [...form.equipmentUsages]
                    next[idx] = { ...u, equipmentId: e.target.value }
                    setForm({ ...form, equipmentUsages: next })
                  }}
                >
                  {equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.name} ({clp(eq.totalCostPerHour)}/h)</option>)}
                </select>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <input
                    type="number"
                    value={u.minutesUsed}
                    onChange={(e) => {
                      const next = [...form.equipmentUsages]
                      next[idx] = { ...u, minutesUsed: e.target.value }
                      setForm({ ...form, equipmentUsages: next })
                    }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>min</span>
                </div>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, equipmentUsages: form.equipmentUsages.filter((_, i) => i !== idx) })}
                  style={{ border: 'none', background: 'none', color: 'var(--red)', fontSize: 16 }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* EXPLICACIÓN Y FORMA DE HACER (PARA RECORDAR Y COMPARTIR) */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>📖 Forma de Hacer y Difusión Social</h2>
            <div>
              <label className="field-label">Pequeña descripción tentadora (para clientes y redes)</label>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ej: Bizcocho húmedo artesanal relleno con manjar de campo..." />
            </div>
            <div>
              <label className="field-label">Paso a paso / Cómo hacerla</label>
              <textarea rows={5} value={form.stepsText} onChange={(e) => setForm({ ...form, stepsText: e.target.value })} placeholder="1. Batir los huevos con el azúcar...\n2. Incorporar harina tamizada...\n3. Hornear a 180°C por 30 minutos..." />
            </div>
            <div>
              <label className="field-label">Tip o secreto especial (Opcional)</label>
              <input value={form.tipsText} onChange={(e) => setForm({ ...form, tipsText: e.target.value })} placeholder="Ej: Usar todos los ingredientes a temperatura ambiente." />
            </div>

            <div className="grid-2">
              <div>
                <label className="field-label">% Margen sugerido para esta receta</label>
                <input type="number" value={form.customMarginPct} onChange={(e) => setForm({ ...form, customMarginPct: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Precio Venta Fijo ($ CLP, vacío = automático)</label>
                <input type="number" value={form.finalSalePrice} onChange={(e) => setForm({ ...form, finalSalePrice: e.target.value })} placeholder="Automático según costo" />
              </div>
            </div>

            <div className="grid-2">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isPublicCatalog} onChange={(e) => setForm({ ...form, isPublicCatalog: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--accent)' }} />
                <span>Mostrar a la venta en mi Vitrina Pública (`/b/{shop?.slug}`)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isPublicRecipe} onChange={(e) => setForm({ ...form, isPublicRecipe: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--accent)' }} />
                <span>Permitir compartir link público de la receta paso a paso</span>
              </label>
            </div>

            <button type="submit" className="btn-primary" style={{ padding: 14 }}>
              💾 Guardar Receta y Calcular Costos
            </button>
          </div>
        </form>
      )}

      {/* ─── MODAL COMPARTIR EN INSTAGRAM, WHATSAPP Y RED ENLACE ─── */}
      {shareModalRecipe && (
        <ShareRecipeModal
          recipe={shareModalRecipe}
          shop={shop}
          enlaceConnected={Boolean(enlace?.connected)}
          onClose={() => setShareModalRecipe(null)}
        />
      )}
    </div>
  )
}

function ShareRecipeModal({ recipe, shop, enlaceConnected, onClose }) {
  const [showPrice, setShowPrice] = useState(true)
  const [previewUrl, setPreviewUrl] = useState('')
  const [cardBlob, setCardBlob] = useState(null)
  const [publishingEnlace, setPublishingEnlace] = useState(false)

  const publicRecipeUrl = shop?.slug ? `${window.location.origin}/r/${shop.slug}/${recipe.id}` : ''

  useEffect(() => {
    renderInstagramRecipeCard({ recipe, shop, showPrice }).then(({ dataUrl, blob }) => {
      setPreviewUrl(dataUrl)
      setCardBlob(blob)
    })
  }, [recipe, shop, showPrice])

  async function handleInstagramShare() {
    const caption = buildWhatsAppRecipeMessage({ recipe, shop, showPrice, publicUrl: publicRecipeUrl })
    const res = await shareOrDownloadImage({
      blob: cardBlob,
      dataUrl: previewUrl,
      fileName: `receta-${recipe.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
      title: recipe.name,
      caption,
    })
    if (res === 'downloaded') {
      alert('📸 ¡Afiche descargado en alta calidad! Ya puedes subirlo a tu Feed o Historia de Instagram.')
    }
  }

  function handleWhatsAppShare() {
    const text = buildWhatsAppRecipeMessage({ recipe, shop, showPrice, publicUrl: publicRecipeUrl })
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  async function handlePublishEnlace() {
    if (!enlaceConnected) {
      alert('Primero vincula tu cuenta en la sección "Red Social Enlace" (puedes probar con código demo 000000).')
      return
    }
    setPublishingEnlace(true)
    try {
      await apiPost('/api/enlace/publish-recipe', {
        recipeId: recipe.id,
        includeSteps: true,
        includePrice: showPrice,
      })
      alert('🌐 ¡Excelente! Tu receta con su foto y preparación fue enviada al muro y galería de Red Social Enlace.')
    } finally {
      setPublishingEnlace(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 14, overflowY: 'auto',
    }}>
      <div className="card" style={{ maxWidth: 520, width: '100%', maxHeight: '92dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="badge badge-accent">MODO PROMOCIÓN & COMUNIDAD</span>
            <h3 style={{ fontSize: 17, fontWeight: 800, marginTop: 3 }}>Compartir "{recipe.name}"</h3>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--muted)' }}>✕</button>
        </div>

        <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          🔒 <strong>Tus costos y ganancias están ocultos.</strong> Solo se comparten los materiales, foto, cómo prepararla y los datos de tu negocio.
        </p>

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Vista previa Instagram"
            style={{ width: '100%', maxHeight: 380, objectFit: 'contain', borderRadius: 12, background: '#111' }}
          />
        )}

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--accent)' }} />
          <span>Incluir sello promocional: <strong>"Encárgala lista por {clp(recipe.costing.pricing.activeSalePrice)}"</strong></span>
        </label>

        <div className="grid-2">
          <button type="button" className="btn-primary" style={{ background: 'linear-gradient(135deg, #E1306C, #F77737)', color: '#fff' }} onClick={handleInstagramShare}>
            📸 Afiche para Instagram
          </button>
          <button type="button" className="btn-primary" style={{ background: '#16A34A', color: '#fff' }} onClick={handleWhatsAppShare}>
            💬 Enviar por WhatsApp
          </button>
        </div>

        <button
          type="button"
          className="btn-primary"
          style={{ background: '#2563EB', color: '#fff' }}
          disabled={publishingEnlace}
          onClick={handlePublishEnlace}
        >
          {publishingEnlace ? 'Publicando...' : '🌐 Publicar Receta y Foto en Red Social Enlace'}
        </button>

        {publicRecipeUrl && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              navigator.clipboard?.writeText(publicRecipeUrl)
              alert('🔗 ¡Link de receta pública copiado!')
            }}
          >
            🔗 Copiar Link Interactivo de la Receta
          </button>
        )}
      </div>
    </div>
  )
}
