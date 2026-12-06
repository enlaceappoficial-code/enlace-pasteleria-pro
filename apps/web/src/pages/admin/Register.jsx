import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiPost } from '../../lib/api'

export default function Register() {
  const nav = useNavigate()
  const [fullName, setFullName] = useState('')
  const [shopName, setShopName] = useState('')
  const [slug, setSlug] = useState('')
  const [businessType, setBusinessType] = useState('pasteleria_panaderia')
  const [phone, setPhone] = useState('+569')
  const [instagram, setInstagram] = useState('@')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loadStarterKit, setLoadStarterKit] = useState(true)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  function handleNameChange(val) {
    setShopName(val)
    const generated = val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
    setSlug(generated)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErr('')
    if (password.length < 6) {
      setErr('La contraseña debe tener al menos 6 caracteres.')
      return
    }
    setLoading(true)
    try {
      await apiPost('/api/auth/register', {
        fullName: fullName || 'Emprendedora',
        shopName,
        slug,
        businessType,
        phone,
        instagram,
        email,
        password,
        loadStarterKit,
      })
      nav('/admin')
    } catch (e) {
      if (e.data?.error === 'EMAIL_EXISTS') setErr('Este correo ya tiene una cuenta registrada.')
      else if (e.data?.error === 'SLUG_EXISTS') setErr(`Ese link ya existe. Prueba con "${e.data.suggestedSlug}".`)
      else setErr('No se pudo crear la cuenta. Revisa los campos.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'var(--bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 18,
    }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: '28px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img src="/logo-icon.svg" alt="Logo" style={{ width: 64, height: 64, marginBottom: 6 }} />
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>
            Crea tu Taller en <span style={{ color: 'var(--accent)' }}>Enlace</span>
          </h1>
          <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
            Cada usuario tiene su recetario, costos e inventario 100% privado.
          </p>
        </div>

        {err && (
          <div style={{
            background: 'var(--red-subtle)', color: 'var(--red)',
            padding: '10px 13px', borderRadius: 10, fontSize: 13, fontWeight: 600, marginBottom: 14,
          }}>
            ⚠️ {err}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="field-label">Tu especialidad</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {[
                { id: 'pasteleria', label: '🎂 Pastelería' },
                { id: 'panaderia', label: '🥖 Panadería' },
                { id: 'pasteleria_panaderia', label: '🧁 Ambos' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBusinessType(opt.id)}
                  style={{
                    padding: '9px 6px',
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 700,
                    border: businessType === opt.id ? '2px solid var(--accent)' : '1px solid var(--border)',
                    background: businessType === opt.id ? 'var(--accent-subtle)' : 'var(--card-2)',
                    color: 'var(--text)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label">Tu nombre</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej: Carolina" required />
            </div>
            <div>
              <label className="field-label">Nombre de tu marca</label>
              <input value={shopName} onChange={(e) => handleNameChange(e.target.value)} placeholder="Ej: Dulces Carolina" required />
            </div>
          </div>

          <div>
            <label className="field-label">Link público de tu vitrina y recetas</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, whiteSpace: 'nowrap' }}>/b/</span>
              <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ''))} placeholder="dulces-carolina" required />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label">WhatsApp Pedidos</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+56912345678" />
            </div>
            <div>
              <label className="field-label">Instagram</label>
              <input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@mipasteleria" />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label">Correo electrónico</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" required />
            </div>
            <div>
              <label className="field-label">Contraseña</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caract." required />
            </div>
          </div>

          <label style={{
            display: 'flex', alignItems: 'flex-start', gap: 10,
            background: 'var(--accent-subtle)', border: '1px solid var(--border-strong)',
            padding: '10px 12px', borderRadius: 11, cursor: 'pointer', fontSize: 12.5,
          }}>
            <input
              type="checkbox"
              checked={loadStarterKit}
              onChange={(e) => setLoadStarterKit(e.target.checked)}
              style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)' }}
            />
            <span>
              <strong>Incluir Kit Inicial Chileno:</strong> precargar harina, huevos, mantequilla, manjar, hornos, servicios básicos y 3 recetas listas para editar.
            </span>
          </label>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', padding: 14, marginTop: 4 }}>
            {loading ? 'Creando taller...' : 'Crear Cuenta y Empezar →'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>¿Ya tienes cuenta? </span>
          <button
            type="button"
            onClick={() => nav('/admin/login')}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 800, fontSize: 13 }}
          >
            Iniciar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
