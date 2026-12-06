import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { apiGet } from '../lib/api'
import { clp, cleanPhoneForWa } from '../lib/format'

export default function PublicCatalog() {
  const { slug } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiGet(`/api/public/shop/${slug}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [slug])

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Cargando vitrina artesanal...</div>
  if (!data?.shop) return <div style={{ padding: 40, textAlign: 'center' }}>Pastelería no encontrada.</div>

  const { shop, catalog } = data
  const waPhone = cleanPhoneForWa(shop.phone)

  function orderProduct(item) {
    const text = `Hola *${shop.name}* 🧁 Vi su vitrina en Enlace y me gustaría encargar: *${item.name}* (${item.yieldQty} ${item.yieldUnit} - ${clp(item.salePrice)}). ¿Tienen disponibilidad?`
    window.open(waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', padding: '24px 14px 60px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="card" style={{ textAlign: 'center', padding: '28px 20px' }}>
          {shop.logoUrl ? (
            <img src={shop.logoUrl} alt={shop.name} style={{ width: 78, height: 78, borderRadius: 20, objectFit: 'cover', marginBottom: 10 }} />
          ) : (
            <img src="/logo-icon.svg" alt={shop.name} style={{ width: 72, height: 72, marginBottom: 8 }} />
          )}
          <div>
            <span className="badge badge-green">{shop.enlaceMsg || 'Elaboración Artesanal a Pedido'}</span>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 900, marginTop: 8 }}>{shop.name}</h1>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>
            {[shop.city, shop.instagram].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div className="grid-2">
          {catalog.map((item) => (
            <div key={item.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
              {item.photoUrl && (
                <img src={item.photoUrl} alt={item.name} style={{ width: '100%', height: 210, objectFit: 'cover', borderRadius: 12 }} />
              )}
              <div>
                <span className="badge badge-accent">{item.category}</span>
                <h2 style={{ fontSize: 18, fontWeight: 800, marginTop: 6 }}>{item.name}</h2>
                {item.description && <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>{item.description}</p>}
              </div>

              <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 21, fontWeight: 900, color: 'var(--accent)' }}>{clp(item.salePrice)}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Rinde {item.yieldQty} {item.yieldUnit}</div>
                </div>
                <div style={{ display: 'flex', gap: 7 }}>
                  {item.isPublicRecipe && (
                    <Link to={`/r/${shop.slug}/${item.id}`} className="btn-secondary" style={{ textDecoration: 'none', fontSize: 12 }}>
                      📖 Ver Receta
                    </Link>
                  )}
                  <button className="btn-primary" style={{ background: '#16A34A', color: '#fff', fontSize: 12.5 }} onClick={() => orderProduct(item)}>
                    📲 Encargar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--muted)', marginTop: 12 }}>
          Impulsado por <strong>Red Social Enlace</strong> · Pastelería & Panadería Pro
        </div>
      </div>
    </div>
  )
}
