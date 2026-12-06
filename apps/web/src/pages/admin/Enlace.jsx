import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiGet, apiPost } from '../../lib/api'
import { clp } from '../../lib/format'

export default function EnlacePage() {
  const { reloadShop } = useOutletContext()
  const [status, setStatus] = useState(null)
  const [recipes, setRecipes] = useState([])
  const [telefono, setTelefono] = useState('')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('Recién horneado disponible hoy')

  // Publicar receta al muro Enlace
  const [selectedRecipeId, setSelectedRecipeId] = useState('')
  const [customComment, setCustomComment] = useState('¡Hoy les comparto con mucho cariño esta receta de nuestro taller! 🧁✨')

  // Publicar oferta relámpago 24h
  const [offerTitle, setOfferTitle] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [normalPrice, setNormalPrice] = useState('')

  async function load() {
    const [st, rec] = await Promise.all([
      apiGet('/api/enlace/status'),
      apiGet('/api/recipes'),
    ])
    setStatus(st)
    setMsg(st.msg || 'Recién horneado disponible hoy')
    const list = rec.recipes || []
    setRecipes(list)
    if (list.length > 0 && !selectedRecipeId) setSelectedRecipeId(list[0].id)
  }

  useEffect(() => { load() }, [])

  async function handleLink(e) {
    e.preventDefault()
    if (!telefono || code.length !== 6) {
      alert('Ingresa tu WhatsApp/ID Enlace y el código de 6 dígitos.')
      return
    }
    try {
      await apiPost('/api/enlace/link', { telefono, code })
      await load()
      await reloadShop()
    } catch (err) {
      alert(err.data?.detalle || 'No se pudo vincular. Puedes probar con el código 000000 en modo demostración local.')
    }
  }

  async function handleUnlink() {
    if (!confirm('¿Desvincular tu pastelería de la Red Social Enlace?')) return
    await apiPost('/api/enlace/unlink', {})
    await load()
    await reloadShop()
  }

  async function toggleDisponible() {
    const next = !status?.disponible
    await apiPost('/api/enlace/toggle', { disponible: next, msg })
    await load()
    await reloadShop()
  }

  async function publishRecipe() {
    if (!selectedRecipeId) return
    await apiPost('/api/enlace/publish-recipe', {
      recipeId: selectedRecipeId,
      includeSteps: true,
      includePrice: true,
      customComment,
    })
    await load()
    alert('🌐 ¡Tu receta y foto fueron publicadas en el muro y galería de Red Social Enlace!')
  }

  async function publishOffer(e) {
    e.preventDefault()
    await apiPost('/api/enlace/publish-offer', {
      titulo: offerTitle,
      precio_oferta: Number(offerPrice),
      precio_normal: Number(normalPrice),
    })
    setOfferTitle('')
    setOfferPrice('')
    setNormalPrice('')
    await load()
    alert('🔥 ¡Oferta del día publicada por 24h en el mapa de tu zona en Red Enlace!')
  }

  async function syncCatalog() {
    await apiPost('/api/enlace/sync-catalog', {})
    await load()
    alert('✅ Vitrina de productos y precios sincronizada con tu perfil público de Enlace.')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>🌐 Conexión con Red Social Enlace</h1>
        <p style={{ fontSize: 13, color: 'var(--muted)' }}>
          Conecta tu taller con la app madre Enlace para aparecer en el mapa de tu barrio, compartir tus recetas con la comunidad y recibir encargos.
        </p>
      </div>

      {/* ESTADO */}
      <div className="grid-3">
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>ESTADO VÍNCULO</div>
          <div style={{ fontSize: 18, fontWeight: 900, marginTop: 4, color: status?.connected ? 'var(--green)' : 'var(--accent)' }}>
            {status?.connected ? '● CONECTADO' : '○ SIN VINCULAR'}
          </div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>MAPA EN VIVO</div>
          <div style={{ fontSize: 18, fontWeight: 900, marginTop: 4, color: status?.disponible ? 'var(--green)' : 'var(--muted)' }}>
            {status?.disponible ? 'HORNEANDO ON' : 'OFFLINE'}
          </div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>COLA SINCRONIZACIÓN</div>
          <div style={{ fontSize: 18, fontWeight: 900, marginTop: 4 }}>
            {status?.queue || 0} pendientes
          </div>
        </div>
      </div>

      {!status?.connected ? (
        <form onSubmit={handleLink} className="card" style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 16.5, fontWeight: 800 }}>🔗 Vincular con Código de 6 Dígitos</h2>
          <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            En tu app móvil <strong>Red Social Enlace</strong> ve a <em>Mi Perfil → Mis Apps → Pastelería</em> para obtener tu código.
            <br />💡 <em>Tip para pruebas locales: usa el código <strong>000000</strong>.</em>
          </p>
          <div>
            <label className="field-label">Tu WhatsApp o ID de Perfil Enlace</label>
            <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="+56987654321" required />
          </div>
          <div>
            <label className="field-label">Código de 6 dígitos</label>
            <input
              value={code}
              maxLength={6}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
              style={{ fontFamily: 'monospace', letterSpacing: 4, fontSize: 17, fontWeight: 800 }}
              required
            />
          </div>
          <button type="submit" className="btn-primary">Vincular con Red Social Enlace</button>
        </form>
      ) : (
        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* DISPONIBILIDAD EN MAPA */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: 16, fontWeight: 800 }}>📍 Visibilidad en el Mapa del Barrio</h2>
                <button
                  type="button"
                  onClick={toggleDisponible}
                  className="btn-primary"
                  style={{ background: status.disponible ? 'var(--green)' : 'var(--muted)', color: '#fff' }}
                >
                  {status.disponible ? 'ENCENDIDO' : 'ENCENDER'}
                </button>
              </div>
              <select
                value={msg}
                onChange={async (e) => {
                  const nextMsg = e.target.value
                  setMsg(nextMsg)
                  await apiPost('/api/enlace/toggle', { disponible: status.disponible, msg: nextMsg })
                }}
              >
                <option value="Recién horneado disponible hoy">🥐 Recién horneado disponible hoy</option>
                <option value="Tortas y pasteles frescos para retiro">🎂 Tortas y pasteles frescos para retiro</option>
                <option value="Agenda abierta para pedidos de la semana">📅 Agenda abierta para pedidos de la semana</option>
                <option value="Pan amasado calentito saliendo ahora">🥖 Pan amasado calentito saliendo ahora</option>
              </select>
            </div>

            {/* PUBLICAR RECETA EN LA RED SOCIAL ENLACE */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>🧁 Compartir Receta y Foto en el Muro Enlace</h2>
              <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Comparte materiales, paso a paso y foto con tus vecinos en Enlace para dar a conocer tu mano repostera.
              </p>
              <select value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)}>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({clp(r.costing.pricing.activeSalePrice)})</option>
                ))}
              </select>
              <textarea
                rows={2}
                value={customComment}
                onChange={(e) => setCustomComment(e.target.value)}
                placeholder="Mensaje para tus vecinos en Enlace..."
              />
              <button type="button" className="btn-primary" style={{ background: '#2563EB', color: '#fff' }} onClick={publishRecipe}>
                🌐 Publicar Receta en Red Enlace
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* OFERTA DEL DÍA */}
            <form onSubmit={publishOffer} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>🔥 Publicar Oferta de Horno (24 Horas)</h2>
              <input value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} placeholder="Ej: Caja 6 Cupcakes + Café o Docena Hallullas" required />
              <div className="grid-2">
                <div>
                  <label className="field-label">Precio Oferta ($)</label>
                  <input type="number" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="6990" required />
                </div>
                <div>
                  <label className="field-label">Precio Normal ($)</label>
                  <input type="number" value={normalPrice} onChange={(e) => setNormalPrice(e.target.value)} placeholder="9500" required />
                </div>
              </div>
              <button type="submit" className="btn-primary">Lanzar Oferta al Feed Local</button>
            </form>

            {/* SINCRONIZAR CATÁLOGO Y DESVINCULAR */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>🔄 Catálogo Público en tu Perfil</h2>
              <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Actualiza automáticamente los productos y precios de tu perfil en la app móvil Enlace.
              </p>
              <button type="button" className="btn-secondary" onClick={syncCatalog}>
                🔄 Sincronizar mis productos ahora
              </button>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                <span>Vinculado como: <strong>{status.enlaceProfileId}</strong></span>
                <button type="button" onClick={handleUnlink} style={{ border: 'none', background: 'none', color: 'var(--red)', fontWeight: 800 }}>
                  Desvincular
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
