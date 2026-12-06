import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { apiGet } from '../../lib/api'
import { clp } from '../../lib/format'

export default function Dashboard() {
  const nav = useNavigate()
  const { openTutorial } = useOutletContext()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  // Calculadora express sin guardar (para salir del paso en 5 segundos)
  const [quickMaterials, setQuickMaterials] = useState(6500)
  const [quickHours, setQuickHours] = useState(1.5)
  const [quickMargin, setQuickMargin] = useState(50)

  useEffect(() => {
    const fetchDash = () => apiGet('/api/dashboard').then(setData).catch(() => {}).finally(() => setLoading(false))
    fetchDash()
    window.addEventListener('pasteleria:cloud-sync', fetchDash)
    return () => window.removeEventListener('pasteleria:cloud-sync', fetchDash)
  }, [])

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>Cargando tu taller...</div>
  }

  const shop = data?.shop || {}
  const kpis = data?.kpis || {}
  const topRecipes = data?.topRecipes || []

  // Cálculo calculadora express
  const hourlyRate = (Number(shop.hourlyLaborRate) || 4500) + (Number(kpis.fixedRatePerHour) || 600) + 550
  const quickTotalCost = Math.round((Number(quickMaterials) || 0) + (Number(quickHours) || 0) * hourlyRate)
  const quickSuggested = Math.ceil((quickTotalCost / (1 - Math.min(Math.max(Number(quickMargin) || 50, 10), 85) / 100)) / 100) * 100

  const publicUrl = shop.slug ? `${window.location.origin}/b/${shop.slug}` : ''

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* HERO BIENVENIDA */}
      <div className="card" style={{
        background: 'linear-gradient(135deg, var(--card) 0%, var(--card-2) 100%)',
        borderLeft: '4px solid var(--accent)',
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14,
      }}>
        <div>
          <span className="badge badge-accent">TALLER INTELIGENTE ENLACE</span>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
            Hola, {shop.name || 'Mi Pastelería'} 🧁
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 3 }}>
            Tus recetas, costos de luz/horno/insumos, lista de compras y vitrina social en un solo lugar.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn-primary" onClick={() => nav('/admin/recetas?new=1')}>
            ➕ Nueva Receta
          </button>
          <button className="btn-secondary" onClick={() => nav('/admin/compras')}>
            🛒 Armar Lista de Compras
          </button>
          <button className="btn-secondary" onClick={openTutorial}>
            ❓ Cómo usar
          </button>
        </div>
      </div>

      {/* KPIs CLAVE */}
      <div className="grid-4">
        <div className="card" style={{ padding: 14, cursor: 'pointer' }} onClick={() => nav('/admin/recetas')}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>RECETAS GUARDADAS</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>{kpis.recipesCount || 0}</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Con materiales y paso a paso</div>
        </div>

        <div className="card" style={{ padding: 14, cursor: 'pointer' }} onClick={() => nav('/admin/costos')}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>INSUMOS Y ENVASES</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{kpis.ingredientsCount || 0}</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Precio por gramo al día</div>
        </div>

        <div className="card" style={{ padding: 14, cursor: 'pointer' }} onClick={() => nav('/admin/costos?tab=gastos')}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>GASTOS BÁSICOS / HORA</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{clp(kpis.fixedRatePerHour || 0)}/h</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Mes: {clp(kpis.monthlyFixedTotal || 0)}</div>
        </div>

        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>MARGEN PROMEDIO</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--green)', marginTop: 4 }}>{kpis.avgMarginPct || 0}%</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Rentabilidad saludable</div>
        </div>
      </div>

      {/* VITRINA Y COMPARTIR RÁPIDO */}
      {publicUrl && (
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 18px' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)' }}>🔗 TU VITRINA Y RECETARIO PÚBLICO PARA INSTAGRAM / WHATSAPP</div>
            <div style={{ fontSize: 13, color: 'var(--muted)', wordBreak: 'break-all', marginTop: 2 }}>{publicUrl}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-secondary"
              onClick={() => {
                navigator.clipboard?.writeText(publicUrl)
                alert('¡Link copiado! Pégalo en tu biografía de Instagram o WhatsApp.')
              }}
            >
              📋 Copiar Link
            </button>
            <a href={publicUrl} target="_blank" rel="noreferrer" className="btn-primary" style={{ textDecoration: 'none' }}>
              Ver Vitrina ↗
            </a>
          </div>
        </div>
      )}

      <div className="grid-2">
        {/* RECETAS DESTACADAS Y SU RENTABILIDAD */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ fontSize: 16.5, fontWeight: 800 }}>🎂 Mis Recetas y Precios Reales</h2>
            <button className="btn-secondary" style={{ padding: '6px 11px', fontSize: 12 }} onClick={() => nav('/admin/recetas')}>
              Ver todas →
            </button>
          </div>

          {topRecipes.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>Aún no tienes recetas. ¡Crea la primera en 1 minuto!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {topRecipes.map((r) => (
                <div
                  key={r.id}
                  onClick={() => nav(`/admin/recetas?open=${r.id}`)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: 11, borderRadius: 12, background: 'var(--card-2)',
                    border: '1px solid var(--border)', cursor: 'pointer',
                  }}
                >
                  {r.photoUrl ? (
                    <img src={r.photoUrl} alt={r.name} style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: 52, height: 52, borderRadius: 10, background: 'var(--accent-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>🧁</div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      Costo todo incl.: <strong>{clp(r.costing.breakdown.totalCost)}</strong> · Rinde {r.yieldQty} {r.yieldUnit}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--accent)' }}>
                      {clp(r.costing.pricing.activeSalePrice)}
                    </div>
                    <span className="badge badge-green">
                      Bolsillo: {clp(r.costing.pricing.totalHomeIncome)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SIMULADOR RÁPIDO DE BOLETA / ENCARGO EXPRESS */}
        <div className="card">
          <h2 style={{ fontSize: 16.5, fontWeight: 800, marginBottom: 4 }}>⚡ Calculadora Rápida al Vuelo</h2>
          <p style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 14 }}>
            ¿Una clienta te pregunta por WhatsApp cuánto sale un pedido nuevo y aún no armas la receta? Calcúlalo en 5 segundos incluyendo tu luz, servicios y tiempo:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div className="grid-2">
              <div>
                <label className="field-label">Gasto aprox. en materiales + caja ($)</label>
                <input type="number" value={quickMaterials} onChange={(e) => setQuickMaterials(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Horas de trabajo + horneado</label>
                <input type="number" step="0.5" value={quickHours} onChange={(e) => setQuickHours(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="field-label">Margen de ganancia deseado: {quickMargin}%</label>
              <input
                type="range" min="20" max="75" value={quickMargin}
                onChange={(e) => setQuickMargin(e.target.value)}
                style={{ padding: 0, accentColor: 'var(--accent)' }}
              />
            </div>

            <div style={{
              background: 'var(--accent-subtle)', border: '1px solid var(--border-strong)',
              borderRadius: 14, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 700 }}>
                  Costo real estimado: {clp(quickTotalCost)}
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, marginTop: 2 }}>
                  Precio de Venta Recomendado:
                </div>
              </div>
              <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--accent)' }}>
                {clp(quickSuggested)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
