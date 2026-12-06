import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { apiGet, apiPost, isSupabaseEnabled } from '../../lib/api'

const NAV_ITEMS = [
  { to: '/admin', label: 'Inicio', emoji: '🏠', exact: true },
  { to: '/admin/recetas', label: 'Recetas', emoji: '🧁' },
  { to: '/admin/costos', label: 'Costos', emoji: '🥣' },
  { to: '/admin/compras', label: 'Compras', emoji: '🛒' },
  { to: '/admin/presupuestos', label: 'Cotizar', emoji: '📋' },
]

const EXTRA_ITEMS = [
  { to: '/admin/enlace', label: 'Red Social Enlace', emoji: '🌐' },
  { to: '/admin/configuracion', label: 'Ajustes de Taller', emoji: '⚙️' },
]

const THEMES = [
  { id: 'crema', label: '🥐 Crema Cocina' },
  { id: 'enlace', label: '⚡ Enlace Oficial' },
  { id: 'rosa', label: '🌸 Rosa Pastelera' },
]

export default function AdminShell() {
  const nav = useNavigate()
  const [shop, setShop] = useState(null)
  const [overhead, setOverhead] = useState(null)
  const [enlace, setEnlace] = useState(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('enlace_pasteleria_theme') || 'crema')
  const [showTutorial, setShowTutorial] = useState(false)

  async function reloadShop() {
    try {
      const [sRes, eRes] = await Promise.all([
        apiGet('/api/shop'),
        apiGet('/api/enlace/status').catch(() => null),
      ])
      setShop(sRes.shop)
      setOverhead(sRes.overhead)
      setEnlace(eRes)
    } catch (e) {
      if (e.status === 401) nav('/admin/login')
    }
  }

  useEffect(() => {
    reloadShop()
    if (!localStorage.getItem('pasteleria_tutorial_seen')) {
      setShowTutorial(true)
    }
    const onCloudSync = () => reloadShop()
    window.addEventListener('pasteleria:cloud-sync', onCloudSync)
    return () => window.removeEventListener('pasteleria:cloud-sync', onCloudSync)
  }, [])

  function changeTheme(next) {
    setTheme(next)
    localStorage.setItem('enlace_pasteleria_theme', next)
    document.documentElement.setAttribute('data-theme', next)
  }

  async function toggleEnlaceDisp() {
    if (!enlace?.connected) {
      nav('/admin/enlace')
      return
    }
    const next = !enlace.disponible
    await apiPost('/api/enlace/toggle', { disponible: next, msg: enlace.msg })
    setEnlace((prev) => ({ ...prev, disponible: next }))
  }

  return (
    <div className="app-shell">
      {/* ── SIDEBAR ESCRITORIO ── */}
      <aside className="desktop-sidebar">
        <div style={{ padding: '20px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 11 }}>
          <img src="/logo-icon.svg" alt="Logo" style={{ width: 42, height: 42, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {shop?.name || 'Mi Pastelería'}
            </div>
            <span className="badge badge-accent" style={{ marginTop: 2 }}>ENLACE PASTELERÍA PRO</span>
          </div>
        </div>

        <div style={{ padding: '14px 12px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--muted)', padding: '4px 10px', textTransform: 'uppercase' }}>
            Gestión Diaria
          </div>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 11, textDecoration: 'none',
                fontSize: 13.5, fontWeight: isActive ? 800 : 600,
                background: isActive ? 'var(--accent-subtle)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text)',
              })}
            >
              <span style={{ fontSize: 17 }}>{item.emoji}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}

          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--muted)', padding: '14px 10px 4px', textTransform: 'uppercase' }}>
            Difusión y Taller
          </div>
          {EXTRA_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 11, textDecoration: 'none',
                fontSize: 13.5, fontWeight: isActive ? 800 : 600,
                background: isActive ? 'var(--accent-subtle)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text)',
              })}
            >
              <span style={{ fontSize: 17 }}>{item.emoji}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}

          {shop?.slug && (
            <a
              href={`/b/${shop.slug}`}
              target="_blank"
              rel="noreferrer"
              style={{
                marginTop: 8, display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 11, textDecoration: 'none',
                fontSize: 13, fontWeight: 700, background: 'var(--card-2)',
                border: '1px solid var(--border)', color: 'var(--text)',
              }}
            >
              <span>🛍️</span>
              <span>Ver mi Vitrina Pública ↗</span>
            </a>
          )}

          <div style={{ marginTop: 'auto', paddingTop: 14 }}>
            <label className="field-label" style={{ paddingLeft: 4 }}>Tema visual</label>
            <select value={theme} onChange={(e) => changeTheme(e.target.value)} style={{ fontSize: 12.5, padding: '8px 10px' }}>
              {THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <button
              type="button"
              onClick={() => window.triggerPWAInstall && window.triggerPWAInstall()}
              className="btn-secondary"
              style={{ width: '100%', marginTop: 8, fontSize: 12 }}
            >
              📲 Instalar App en este dispositivo
            </button>
            <button
              type="button"
              onClick={() => setShowTutorial(true)}
              className="btn-secondary"
              style={{ width: '100%', marginTop: 6, fontSize: 12 }}
            >
              ❓ Guía rápida paso a paso
            </button>
          </div>
        </div>

        <div style={{
          padding: '12px 14px', borderTop: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <img src="/enlace-logo.png" alt="Enlace" style={{ height: 22 }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--muted)' }}>Red Enlace</span>
          </div>
          <button
            type="button"
            onClick={toggleEnlaceDisp}
            style={{
              border: '1px solid var(--border)',
              background: enlace?.disponible ? 'var(--green-subtle)' : 'var(--card-2)',
              color: enlace?.disponible ? 'var(--green)' : 'var(--muted)',
              borderRadius: 999, padding: '4px 10px', fontSize: 10.5, fontWeight: 800,
            }}
          >
            {enlace?.connected ? (enlace.disponible ? '● HORNEANDO ON' : '○ OFFLINE') : 'VINCULAR'}
          </button>
        </div>
      </aside>

      {/* ── HEADER MÓVIL ── */}
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <img src="/logo-icon.svg" alt="Logo" style={{ width: 34, height: 34 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {shop?.name || 'Pastelería Pro'}
            </div>
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent)' }}>
              {isSupabaseEnabled ? '☁️ EN LÍNEA · MULTI-TELÉFONO' : 'ENLACE DULCE & PAN'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => window.triggerPWAInstall && window.triggerPWAInstall()}
            style={{ background: 'var(--accent-subtle)', color: 'var(--accent)', border: '1px solid var(--border-strong)', borderRadius: 9, padding: '6px 8px', fontSize: 11, fontWeight: 800 }}
            title="Instalar en teléfono"
          >
            📲 App
          </button>
          <button
            type="button"
            onClick={() => {
              const idx = THEMES.findIndex((t) => t.id === theme)
              changeTheme(THEMES[(idx + 1) % THEMES.length].id)
            }}
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)', borderRadius: 9, width: 33, height: 33 }}
            title="Cambiar tema de color"
          >
            🎨
          </button>
          <button
            type="button"
            onClick={() => nav('/admin/enlace')}
            style={{
              background: enlace?.disponible ? 'var(--green-subtle)' : 'var(--card-2)',
              color: enlace?.disponible ? 'var(--green)' : 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 9, padding: '6px 9px', fontSize: 11, fontWeight: 800,
            }}
          >
            🌐 Enlace
          </button>
          <button
            type="button"
            onClick={() => nav('/admin/configuracion')}
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)', borderRadius: 9, width: 33, height: 33 }}
            title="Configuración"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* ── CONTENIDO PRINCIPAL ── */}
      <main className="main-scroll">
        <div className="page-wrap">
          <Outlet context={{ shop, overhead, enlace, reloadShop, openTutorial: () => setShowTutorial(true) }} />
        </div>
      </main>

      {/* ── BARRA INFERIOR MÓVIL ── */}
      <nav className="mobile-bottom-nav">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.exact}
            style={({ isActive }) => ({
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '8px 2px',
              textDecoration: 'none',
              color: isActive ? 'var(--accent)' : 'var(--muted)',
              fontWeight: isActive ? 800 : 600,
              fontSize: 10.5,
              gap: 2,
            })}
          >
            <span style={{ fontSize: 19 }}>{item.emoji}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {showTutorial && (
        <TutorialModal
          onClose={() => {
            localStorage.setItem('pasteleria_tutorial_seen', '1')
            setShowTutorial(false)
          }}
        />
      )}
    </div>
  )
}

function TutorialModal({ onClose }) {
  const [step, setStep] = useState(0)
  const steps = [
    {
      emoji: '🧁',
      title: '¡Adiós al cuaderno y la calculadora!',
      body: 'Aquí ingresas una sola vez cuánto te cuestan tus insumos (harina, mantequilla, huevos, cajas), tus hornos y tus cuentas básicas (luz, agua, gas). La app calcula cada gramo y minuto por ti.',
    },
    {
      emoji: '💰',
      title: 'Precios sugeridos donde nunca pierdes',
      body: 'Al armar una receta, verás cuánto cuesta en materiales, empaque, horno, servicios básicos y TU mano de obra. La app te propone 3 precios listos: Mayorista, Ideal Sugerido y Premium.',
    },
    {
      emoji: '⚖️',
      title: 'Ajusta porciones y compra sin olvidar nada',
      body: '¿Te pidieron una torta del doble de porciones o 3 tandas de pan? Ajusta con un toque y ve a "Compras": la app suma todos los ingredientes y te envía la lista al WhatsApp para el súper.',
    },
    {
      emoji: '📸',
      title: 'Promociona en Instagram, WhatsApp y Red Enlace',
      body: 'Sube la foto de tu pastel o pan, agrega la forma de hacer y genera en 1 clic un afiche hermoso para Instagram, compártelo por WhatsApp o publícalo directo en Red Social Enlace (¡sin mostrar jamás tus costos secretos!).',
    },
  ]
  const curr = steps[step]

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 16,
    }}>
      <div className="card" style={{ maxWidth: 420, width: '100%', padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span className="badge badge-accent">PASO {step + 1} DE {steps.length}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, color: 'var(--muted)' }}>✕</button>
        </div>
        <div style={{ fontSize: 42, marginBottom: 8 }}>{curr.emoji}</div>
        <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>{curr.title}</h3>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.55, marginBottom: 20 }}>{curr.body}</p>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          {step > 0 ? (
            <button className="btn-secondary" onClick={() => setStep(step - 1)}>← Anterior</button>
          ) : <div />}
          <button
            className="btn-primary"
            onClick={() => (step < steps.length - 1 ? setStep(step + 1) : onClose())}
          >
            {step < steps.length - 1 ? 'Siguiente →' : '¡Empezar a hornear!'}
          </button>
        </div>
      </div>
    </div>
  )
}
