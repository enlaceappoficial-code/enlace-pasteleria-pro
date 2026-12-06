import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { apiGet } from '../lib/api'
import { clp, cleanPhoneForWa } from '../lib/format'

export default function PublicRecipe() {
  const { slug, recipeId } = useParams()
  const [data, setData] = useState(null)
  const [factor, setFactor] = useState(1)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiGet(`/api/public/recipe/${slug}/${recipeId}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [slug, recipeId])

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Cargando receta artesanal...</div>
  if (!data?.recipe) return <div style={{ padding: 40, textAlign: 'center' }}>Esta receta no está disponible públicamente.</div>

  const { shop, recipe } = data
  const waPhone = cleanPhoneForWa(shop.phone)

  function orderReadyMade() {
    const text = `Hola *${shop.name}* 🧁 Estaba viendo su receta de *${recipe.name}* y ¡prefiero encargársela hecha a ustedes! ¿Para cuándo tienen cupo?`
    window.open(waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', padding: '22px 14px 60px' }}>
      <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to={`/b/${shop.slug}`} className="btn-secondary" style={{ textDecoration: 'none' }}>
            ← Ver catálogo de {shop.name}
          </Link>
          <span className="badge badge-accent">RECETA PASO A PASO</span>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {recipe.photoUrl && (
            <img src={recipe.photoUrl} alt={recipe.name} style={{ width: '100%', maxHeight: 340, objectFit: 'cover', borderRadius: 14 }} />
          )}
          <div>
            <span className="badge badge-accent">{recipe.category}</span>
            <h1 style={{ fontSize: 25, fontWeight: 900, marginTop: 6 }}>{recipe.name}</h1>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 3 }}>
              Compartida con cariño por <strong>{shop.name}</strong> {shop.instagram ? `(${shop.instagram})` : ''}
            </div>
            {recipe.description && <p style={{ fontSize: 14, color: 'var(--text)', marginTop: 8 }}>{recipe.description}</p>}
          </div>

          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8,
            background: 'var(--card-2)', padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)',
          }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              🥣 Porciones: <strong>{+(recipe.yieldQty * factor).toFixed(1)} {recipe.yieldUnit}</strong>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[0.5, 1, 2].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFactor(f)}
                  className={factor === f ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                >
                  {f}×
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div>
              <h2 style={{ fontSize: 16.5, fontWeight: 800, marginBottom: 8 }}>🥣 Materiales / Ingredientes</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {recipe.ingredients.map((ing, idx) => (
                  <div key={idx} style={{ padding: '8px 10px', borderRadius: 9, background: 'var(--card-2)', fontSize: 13.5 }}>
                    <strong>{+(ing.quantity * factor).toFixed(1)} {ing.unit}</strong> de {ing.name}
                    {ing.note ? <span style={{ color: 'var(--muted)' }}> ({ing.note})</span> : ''}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 style={{ fontSize: 16.5, fontWeight: 800, marginBottom: 8 }}>👩‍🍳 Cómo Prepararla</h2>
              <p style={{ fontSize: 13.5, whiteSpace: 'pre-line', lineHeight: 1.65 }}>
                {recipe.stepsText || 'Seguir preparación tradicional del taller.'}
              </p>
              {recipe.tipsText && (
                <div style={{ marginTop: 12, background: 'var(--accent-subtle)', padding: 12, borderRadius: 11, fontSize: 13 }}>
                  💡 <strong>Secreto:</strong> {recipe.tipsText}
                </div>
              )}
            </div>
          </div>

          {/* CTA PROMOCIONAL DEL EMPRENDIMIENTO */}
          <div style={{
            marginTop: 6, background: 'var(--accent-subtle)', border: '1.5px solid var(--border-strong)',
            borderRadius: 16, padding: 18, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12,
          }}>
            <div>
              <div style={{ fontWeight: 900, fontSize: 16 }}>💛 ¿Te antojaste y prefieres que la horneemos por ti?</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                Encárgala recién hecha a <strong>{shop.name}</strong> por <strong>{clp(recipe.salePrice)}</strong> ({recipe.yieldQty} {recipe.yieldUnit}).
              </div>
            </div>
            <button className="btn-primary" style={{ background: '#16A34A', color: '#fff' }} onClick={orderReadyMade}>
              📲 Pedir lista por WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
