import { useEffect, useState } from 'react'
import { useSearchParams, useOutletContext } from 'react-router-dom'
import { apiGet, apiPost, apiPatch, apiDelete } from '../../lib/api'
import { clp, INGREDIENT_CATEGORIES, EXPENSE_CATEGORIES } from '../../lib/format'

export default function CostosBase() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { shop, reloadShop } = useOutletContext()
  const activeTab = searchParams.get('tab') || 'insumos'

  const [ingredients, setIngredients] = useState([])
  const [equipment, setEquipment] = useState([])
  const [expenses, setExpenses] = useState([])
  const [overhead, setOverhead] = useState(null)
  const [searchIng, setSearchIng] = useState('')
  const [filterCat, setFilterCat] = useState('all')

  // Formulario Insumo
  const [editingIng, setEditingIng] = useState(null)
  const [ingForm, setIngForm] = useState({
    name: '', category: 'secos', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: '', wastePct: 0, stockQty: 0, supplier: '',
  })

  // Formulario Maquinaria
  const [eqForm, setEqForm] = useState({
    name: '', energyType: 'electricidad', powerKw: 2.0, gasGramsPerHour: 250, purchasePrice: 180000, usefulLifeHours: 3000,
  })

  // Formulario Gasto Básico
  const [expForm, setExpForm] = useState({
    nombre: '', categoria: 'luz', monto: '',
  })

  // Parámetros globales de tarifas y mano de obra
  const [ratesForm, setRatesForm] = useState({
    hourlyLaborRate: 4500,
    monthlyWorkHours: 120,
    electricityKwhCost: 240,
    gasKgCost: 1850,
  })
  const [savingRates, setSavingRates] = useState(false)

  async function loadAll() {
    const [rIng, rEq, rExp] = await Promise.all([
      apiGet('/api/ingredients'),
      apiGet('/api/equipment'),
      apiGet('/api/expenses'),
    ])
    setIngredients(rIng.ingredients || [])
    setEquipment(rEq.equipment || [])
    setExpenses(rExp.expenses || [])
    setOverhead(rExp.overhead || null)
  }

  useEffect(() => {
    loadAll()
    const onSync = () => { if (!editingIng) loadAll() }
    window.addEventListener('pasteleria:cloud-sync', onSync)
    return () => window.removeEventListener('pasteleria:cloud-sync', onSync)
  }, [editingIng])

  useEffect(() => {
    if (shop) {
      setRatesForm({
        hourlyLaborRate: shop.hourlyLaborRate ?? 4500,
        monthlyWorkHours: shop.monthlyWorkHours ?? 120,
        electricityKwhCost: shop.electricityKwhCost ?? 240,
        gasKgCost: shop.gasKgCost ?? 1850,
      })
    }
  }, [shop])

  async function saveIngredient(e) {
    e.preventDefault()
    if (!ingForm.name || ingForm.purchasePrice === '') return
    if (editingIng) {
      await apiPatch(`/api/ingredients/${editingIng.id}`, ingForm)
    } else {
      await apiPost('/api/ingredients', ingForm)
    }
    setEditingIng(null)
    setIngForm({ name: '', category: 'secos', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: '', wastePct: 0, stockQty: 0, supplier: '' })
    await loadAll()
  }

  function startEditIng(ing) {
    setEditingIng(ing)
    setIngForm({
      name: ing.name,
      category: ing.category,
      purchaseQty: ing.purchaseQty,
      purchaseUnit: ing.purchaseUnit,
      purchasePrice: ing.purchasePrice,
      wastePct: ing.wastePct || 0,
      stockQty: ing.stockQty || 0,
      supplier: ing.supplier || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteIngredient(id) {
    if (!confirm('¿Eliminar este insumo?')) return
    await apiDelete(`/api/ingredients/${id}`)
    await loadAll()
  }

  async function saveEquipment(e) {
    e.preventDefault()
    if (!eqForm.name) return
    await apiPost('/api/equipment', eqForm)
    setEqForm({ name: '', energyType: 'electricidad', powerKw: 2.0, gasGramsPerHour: 250, purchasePrice: 180000, usefulLifeHours: 3000 })
    await loadAll()
  }

  async function deleteEquipment(id) {
    if (!confirm('¿Eliminar este equipo?')) return
    await apiDelete(`/api/equipment/${id}`)
    await loadAll()
  }

  async function saveExpense(e) {
    e.preventDefault()
    if (!expForm.nombre || expForm.monto === '') return
    await apiPost('/api/expenses', expForm)
    setExpForm({ nombre: '', categoria: 'luz', monto: '' })
    await loadAll()
    reloadShop()
  }

  async function deleteExpense(id) {
    await apiDelete(`/api/expenses/${id}`)
    await loadAll()
    reloadShop()
  }

  async function saveRates(e) {
    e.preventDefault()
    setSavingRates(true)
    await apiPatch('/api/shop', {
      hourlyLaborRate: Number(ratesForm.hourlyLaborRate),
      monthlyWorkHours: Number(ratesForm.monthlyWorkHours),
      electricityKwhCost: Number(ratesForm.electricityKwhCost),
      gasKgCost: Number(ratesForm.gasKgCost),
    })
    await reloadShop()
    await loadAll()
    setSavingRates(false)
    alert('✅ Tarifas de luz, gas y mano de obra actualizadas en todas tus recetas.')
  }

  const filteredIngredients = ingredients.filter((i) => {
    const matchText = i.name.toLowerCase().includes(searchIng.toLowerCase())
    const matchCat = filterCat === 'all' || i.category === filterCat
    return matchText && matchCat
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>🥣 Mis Costos: Insumos, Maquinaria y Cuentas</h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
          Registra aquí cuánto pagas al comprar. Si sube la mantequilla o la luz, cámbialo aquí y todas tus recetas se recalcularán solas.
        </p>
      </div>

      {/* PESTAÑAS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {[
          { id: 'insumos', label: `🥣 Insumos (${ingredients.length})` },
          { id: 'maquinaria', label: `🔌 Maquinaria (${equipment.length})` },
          { id: 'gastos', label: '💡 Luz, Agua y Sueldo' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSearchParams({ tab: t.id })}
            style={{
              padding: '11px 8px',
              borderRadius: 12,
              fontWeight: 800,
              fontSize: 12.5,
              border: activeTab === t.id ? '2px solid var(--accent)' : '1px solid var(--border)',
              background: activeTab === t.id ? 'var(--accent-subtle)' : 'var(--card)',
              color: activeTab === t.id ? 'var(--accent)' : 'var(--text)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── TAB 1: INSUMOS Y ENVASES ─── */}
      {activeTab === 'insumos' && (
        <>
          <form onSubmit={saveIngredient} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>
                {editingIng ? `✏️ Editando: ${editingIng.name}` : '➕ Agregar Insumo o Caja/Envase'}
              </h2>
              {editingIng && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingIng(null)
                    setIngForm({ name: '', category: 'secos', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: '', wastePct: 0, stockQty: 0, supplier: '' })
                  }}
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid-3">
              <div>
                <label className="field-label">Nombre del material / envase</label>
                <input
                  value={ingForm.name}
                  onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                  placeholder="Ej: Chocolate Cobertura Bitter"
                  required
                />
              </div>
              <div>
                <label className="field-label">Categoría</label>
                <select value={ingForm.category} onChange={(e) => setIngForm({ ...ingForm, category: e.target.value })}>
                  {INGREDIENT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Dónde lo compras (Opcional)</label>
                <input
                  value={ingForm.supplier}
                  onChange={(e) => setIngForm({ ...ingForm, supplier: e.target.value })}
                  placeholder="Ej: Casa Costa / Mayorista"
                />
              </div>
            </div>

            <div className="grid-4">
              <div>
                <label className="field-label">Cantidad que trae el envase</label>
                <input
                  type="number" step="0.01"
                  value={ingForm.purchaseQty}
                  onChange={(e) => setIngForm({ ...ingForm, purchaseQty: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="field-label">Unidad de compra</label>
                <select value={ingForm.purchaseUnit} onChange={(e) => setIngForm({ ...ingForm, purchaseUnit: e.target.value })}>
                  <option value="kg">Kilogramos (kg)</option>
                  <option value="g">Gramos (g)</option>
                  <option value="l">Litros (L)</option>
                  <option value="ml">Mililitros (ml / cc)</option>
                  <option value="un">Unidades (un)</option>
                </select>
              </div>
              <div>
                <label className="field-label">Precio pagado ($ CLP)</label>
                <input
                  type="number"
                  value={ingForm.purchasePrice}
                  onChange={(e) => setIngForm({ ...ingForm, purchasePrice: e.target.value })}
                  placeholder="Ej: 4990"
                  required
                />
              </div>
              <div>
                <label className="field-label">Tengo hoy en despensa (g/ml/un)</label>
                <input
                  type="number" step="0.1"
                  value={ingForm.stockQty}
                  onChange={(e) => setIngForm({ ...ingForm, stockQty: e.target.value })}
                  placeholder="0"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>% Merma (restos/cáscara):</span>
                <input
                  type="number" min="0" max="50"
                  value={ingForm.wastePct}
                  onChange={(e) => setIngForm({ ...ingForm, wastePct: e.target.value })}
                  style={{ width: 76, padding: '7px 10px' }}
                />
              </div>
              <button type="submit" className="btn-primary">
                {editingIng ? 'Guardar Cambios' : 'Guardar Insumo'}
              </button>
            </div>
          </form>

          {/* BUSCADOR Y LISTA DE INSUMOS */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="grid-2">
              <input
                placeholder="🔍 Buscar harina, manjar, cajas..."
                value={searchIng}
                onChange={(e) => setSearchIng(e.target.value)}
              />
              <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
                <option value="all">Todas las categorías</option>
                {INGREDIENT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredIngredients.map((ing) => (
                <div
                  key={ing.id}
                  style={{
                    display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                    padding: '11px 13px', borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 190 }}>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{ing.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      Compra: <strong>{ing.purchaseQty} {ing.purchaseUnit}</strong> por <strong>{clp(ing.purchasePrice)}</strong>
                      {ing.supplier ? ` · ${ing.supplier}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div className="badge badge-accent">
                        {ing.baseUnit === 'un'
                          ? `${clp(ing.effectiveUnitCost)} c/u`
                          : `${clp(ing.costPer100)} cada 100 ${ing.baseUnit}`}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
                        En casa: <strong>{ing.stockQty || 0} {ing.baseUnit}</strong>
                      </div>
                    </div>
                    <button type="button" className="btn-secondary" style={{ padding: '7px 10px' }} onClick={() => startEditIng(ing)}>✏️</button>
                    <button type="button" className="btn-secondary" style={{ padding: '7px 10px', color: 'var(--red)' }} onClick={() => deleteIngredient(ing.id)}>🗑️</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ─── TAB 2: MAQUINARIA Y ENERGÍA ─── */}
      {activeTab === 'maquinaria' && (
        <>
          <form onSubmit={saveEquipment} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>🔌 Agregar Horno, Batidora o Refrigerador</h2>
            <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Calculamos cuánto gasta en electricidad o gas por hora y cuánto debes guardar por desgaste para renovar tu máquina en el futuro.
            </p>
            <div className="grid-3">
              <div>
                <label className="field-label">Nombre del equipo</label>
                <input value={eqForm.name} onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })} placeholder="Ej: Horno Eléctrico Thomas 60L" required />
              </div>
              <div>
                <label className="field-label">Tipo de energía</label>
                <select value={eqForm.energyType} onChange={(e) => setEqForm({ ...eqForm, energyType: e.target.value })}>
                  <option value="electricidad">⚡ Eléctrico (kW)</option>
                  <option value="gas">🔥 A Gas Licuado</option>
                  <option value="manual">🥣 Sin consumo energético (Moldes/Mesón)</option>
                </select>
              </div>
              {eqForm.energyType === 'electricidad' ? (
                <div>
                  <label className="field-label">Potencia en kW (Ej: 2000W = 2.0)</label>
                  <input type="number" step="0.05" value={eqForm.powerKw} onChange={(e) => setEqForm({ ...eqForm, powerKw: e.target.value })} />
                </div>
              ) : eqForm.energyType === 'gas' ? (
                <div>
                  <label className="field-label">Consumo Gas (gramos por hora)</label>
                  <input type="number" value={eqForm.gasGramsPerHour} onChange={(e) => setEqForm({ ...eqForm, gasGramsPerHour: e.target.value })} />
                </div>
              ) : <div />}
            </div>

            <div className="grid-3">
              <div>
                <label className="field-label">Cuánto te costó la máquina ($)</label>
                <input type="number" value={eqForm.purchasePrice} onChange={(e) => setEqForm({ ...eqForm, purchasePrice: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Vida útil estimada (horas de uso)</label>
                <input type="number" value={eqForm.usefulLifeHours} onChange={(e) => setEqForm({ ...eqForm, usefulLifeHours: e.target.value })} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>Guardar Equipo</button>
              </div>
            </div>
          </form>

          <div className="grid-2">
            {equipment.map((eq) => (
              <div key={eq.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{eq.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                    Energía ({eq.energyType}): <strong>{clp(eq.energyCostPerHour)}/h</strong> · Desgaste máquina: <strong>{clp(eq.depreciationPerHour)}/h</strong>
                  </div>
                  <div style={{ marginTop: 6 }} className="badge badge-accent">
                    Costo total uso: {clp(eq.totalCostPerHour)} por hora
                  </div>
                </div>
                <button type="button" className="btn-secondary" style={{ color: 'var(--red)' }} onClick={() => deleteEquipment(eq.id)}>🗑️</button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ─── TAB 3: SERVICIOS BÁSICOS Y MANO DE OBRA ─── */}
      {activeTab === 'gastos' && (
        <div className="grid-2">
          <form onSubmit={saveRates} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>👩‍🍳 Tu Mano de Obra y Tarifas de Energía</h2>
            <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Nunca regales tu tiempo: define cuánto quieres ganar por cada hora cocinando y cuántas horas al mes dedicas al negocio.
            </p>

            <div className="grid-2">
              <div>
                <label className="field-label">Valor de TU hora de trabajo ($ CLP)</label>
                <input type="number" value={ratesForm.hourlyLaborRate} onChange={(e) => setRatesForm({ ...ratesForm, hourlyLaborRate: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Horas que trabajas al mes</label>
                <input type="number" value={ratesForm.monthlyWorkHours} onChange={(e) => setRatesForm({ ...ratesForm, monthlyWorkHours: e.target.value })} />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="field-label">Tarifa Electricidad ($ por kWh)</label>
                <input type="number" value={ratesForm.electricityKwhCost} onChange={(e) => setRatesForm({ ...ratesForm, electricityKwhCost: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Precio Gas ($ por kg, balón 15kg ≈ $27.750)</label>
                <input type="number" value={ratesForm.gasKgCost} onChange={(e) => setRatesForm({ ...ratesForm, gasKgCost: e.target.value })} />
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={savingRates}>
              {savingRates ? 'Guardando...' : 'Guardar Sueldo y Tarifas'}
            </button>
          </form>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>💡 Cuentas Mensuales y Servicios Básicos</h2>
            <div style={{
              background: 'var(--accent-subtle)', padding: 12, borderRadius: 12,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 700 }}>Total mensual servicios fijos</div>
                <div style={{ fontSize: 19, fontWeight: 800 }}>{clp(overhead?.totalMonthlyFixed || 0)} / mes</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 700 }}>Prorrateo automático</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--accent)' }}>{clp(overhead?.fixedRatePerHour || 0)} / hora</div>
              </div>
            </div>

            <form onSubmit={saveExpense} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 0.9fr auto', gap: 6 }}>
              <input placeholder="Ej: Agua potable" value={expForm.nombre} onChange={(e) => setExpForm({ ...expForm, nombre: e.target.value })} required />
              <select value={expForm.categoria} onChange={(e) => setExpForm({ ...expForm, categoria: e.target.value })}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input type="number" placeholder="$ Mes" value={expForm.monto} onChange={(e) => setExpForm({ ...expForm, monto: e.target.value })} required />
              <button type="submit" className="btn-primary" style={{ padding: '0 14px' }}>+</button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {expenses.map((ex) => (
                <div key={ex.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '9px 12px', borderRadius: 10, background: 'var(--card-2)', border: '1px solid var(--border)',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ex.nombre}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>{ex.categoria}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong style={{ fontSize: 14 }}>{clp(ex.monto)}</strong>
                    <button type="button" onClick={() => deleteExpense(ex.id)} style={{ background: 'none', border: 'none', color: 'var(--red)' }}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
