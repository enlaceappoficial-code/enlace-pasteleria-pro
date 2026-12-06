import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiGet, apiPost, apiPatch } from '../../lib/api'
import { clp, cleanPhoneForWa } from '../../lib/format'

export default function Compras() {
  const { shop } = useOutletContext()
  const [recipes, setRecipes] = useState([])
  const [batchesByRecipe, setBatchesByRecipe] = useState({})
  const [shopping, setShopping] = useState({ items: [], totalEstimatedPurchaseCLP: 0, totalExactUsageCostCLP: 0 })
  const [checks, setChecks] = useState({})
  const [onlyMissing, setOnlyMissing] = useState(false)

  async function loadInitial() {
    const r = await apiGet('/api/recipes')
    const list = r.recipes || []
    setRecipes(list)
    if (list.length > 0) {
      const res = await apiPost('/api/shopping-list/calculate', { selections: [] })
      if (res.savedSelections && Object.keys(res.savedSelections).length > 0) {
        setBatchesByRecipe(res.savedSelections)
        setShopping(res)
        if (res.checks) setChecks(res.checks)
      } else {
        const initial = { [list[0].id]: 1 }
        setBatchesByRecipe(initial)
        recalculate(initial, false)
      }
    }
  }

  useEffect(() => {
    loadInitial()
    window.addEventListener('pasteleria:cloud-sync', loadInitial)
    return () => window.removeEventListener('pasteleria:cloud-sync', loadInitial)
  }, [])

  async function recalculate(nextMap, saveSelections = true) {
    const selections = Object.entries(nextMap)
      .filter(([, b]) => Number(b) > 0)
      .map(([recipeId, batches]) => ({ recipeId, batches: Number(batches) }))

    const res = await apiPost('/api/shopping-list/calculate', { selections, saveSelections })
    setShopping(res)
    if (res.checks) setChecks(res.checks)
  }

  function adjustBatch(recipeId, delta) {
    const curr = Number(batchesByRecipe[recipeId] || 0)
    const nextVal = Math.max(0, +(curr + delta).toFixed(1))
    const nextMap = { ...batchesByRecipe, [recipeId]: nextVal }
    setBatchesByRecipe(nextMap)
    recalculate(nextMap)
  }

  async function toggleCheck(ingredientId) {
    const next = { ...checks, [ingredientId]: !checks[ingredientId] }
    setChecks(next)
    await apiPatch('/api/shopping-list/checks', { checks: next }).catch(() => {})
  }

  async function clearChecks() {
    setChecks({})
    await apiPatch('/api/shopping-list/checks', { checks: {} }).catch(() => {})
  }

  function shareWhatsAppList() {
    const visibleItems = shopping.items.filter((it) => (!onlyMissing || it.missingBaseQty > 0) && !checks[it.ingredientId])
    if (visibleItems.length === 0) {
      alert('No hay insumos pendientes por comprar en la lista.')
      return
    }
    const chosenRecipes = recipes
      .filter((r) => Number(batchesByRecipe[r.id]) > 0)
      .map((r) => `• ${batchesByRecipe[r.id]}x ${r.name}`)
      .join('\n')

    const lines = visibleItems.map((it) => {
      const buyHint = it.packsToBuy > 0 ? ` → Comprar ${it.packsToBuy} (${it.packLabel}) aprox. ${clp(it.estimatedBuyCost)}` : ' (En despensa)'
      return `⬜ *${it.name}*: necesito ${it.requiredFormatted}${buyHint}`
    }).join('\n')

    const text = `🛒 *LISTA DE COMPRAS - ${shop?.name || 'Pastelería'}*\n\n👩‍🍳 *Para preparar:*\n${chosenRecipes}\n\n🥣 *Materiales e Insumos:*\n${lines}\n\n💰 *Presupuesto estimado compra:* ${clp(shopping.totalEstimatedPurchaseCLP)}`
    const phone = cleanPhoneForWa(shop?.phone)
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, '_blank')
  }

  const displayedItems = shopping.items.filter((it) => !onlyMissing || it.missingBaseQty > 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>🛒 Lista de Compras sin Olvidar Nada</h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
          Elige qué recetas vas a preparar y cuántas tandas. Sumamos cada gramo, huevo y caja automáticamente.
        </p>
      </div>

      <div className="grid-2">
        {/* PASO 1: SELECCIONAR RECETAS A HORNEAR */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800 }}>1️⃣ ¿Qué vas a preparar hoy o esta semana?</h2>
          {recipes.map((r) => {
            const count = Number(batchesByRecipe[r.id] || 0)
            return (
              <div
                key={r.id}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  padding: '10px 12px', borderRadius: 12,
                  background: count > 0 ? 'var(--accent-subtle)' : 'var(--card-2)',
                  border: count > 0 ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5 }}>{r.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    1 tanda = {r.yieldQty} {r.yieldUnit}
                    {count > 0 ? ` → Harás ${+(r.yieldQty * count).toFixed(1)} ${r.yieldUnit}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <button type="button" className="btn-secondary" style={{ width: 32, height: 32, padding: 0 }} onClick={() => adjustBatch(r.id, -0.5)}>−</button>
                  <span style={{ minWidth: 36, textAlign: 'center', fontWeight: 900, fontSize: 14 }}>{count}x</span>
                  <button type="button" className="btn-primary" style={{ width: 32, height: 32, padding: 0 }} onClick={() => adjustBatch(r.id, 0.5)}>+</button>
                </div>
              </div>
            )
          })}
        </div>

        {/* PASO 2: LISTA CONSOLIDADA PARA EL SÚPER */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>2️⃣ Materiales Consolidados ({displayedItems.length})</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn-secondary" style={{ fontSize: 11.5, padding: '6px 10px' }} onClick={clearChecks}>
                Limpiar marcas
              </button>
              <button type="button" className="btn-primary" style={{ fontSize: 12, padding: '7px 12px', background: '#16A34A', color: '#fff' }} onClick={shareWhatsAppList}>
                📲 Enviar a WhatsApp
              </button>
            </div>
          </div>

          <div style={{
            background: 'var(--card-2)', border: '1px solid var(--border)', borderRadius: 12, padding: 12,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8,
          }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>COSTO EXACTO RECETAS</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{clp(shopping.totalExactUsageCostCLP)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>COMPRA EN SÚPER (ENVASES CERRADOS)</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: 'var(--accent)' }}>{clp(shopping.totalEstimatedPurchaseCLP)}</div>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={onlyMissing}
              onChange={(e) => setOnlyMissing(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
            />
            <span>Ocultar lo que ya me alcanza con mi stock en despensa</span>
          </label>

          {displayedItems.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)', padding: 16, textAlign: 'center' }}>
              Selecciona al menos una receta a la izquierda o tienes todo en despensa 🎉
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {displayedItems.map((it) => {
                const done = Boolean(checks[it.ingredientId])
                return (
                  <div
                    key={it.ingredientId}
                    onClick={() => toggleCheck(it.ingredientId)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 12px', borderRadius: 11, cursor: 'pointer',
                      background: done ? 'var(--bg-soft)' : 'var(--card-2)',
                      border: '1px solid var(--border)',
                      opacity: done ? 0.58 : 1,
                    }}
                  >
                    <div style={{ fontSize: 18 }}>{done ? '✅' : '⬜'}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 13.5, textDecoration: done ? 'line-through' : 'none' }}>
                        {it.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        Necesitas: <strong>{it.requiredFormatted}</strong> · En casa: {it.stockFormatted}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      {it.packsToBuy > 0 ? (
                        <>
                          <div className="badge badge-accent">Comprar {it.packsToBuy} × {it.packLabel}</div>
                          <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 2 }}>{clp(it.estimatedBuyCost)}</div>
                        </>
                      ) : (
                        <span className="badge badge-green">En despensa</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
