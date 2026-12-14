import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiPost, isCloudSupabaseConfigured } from '../../lib/api'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState(isCloudSupabaseConfigured ? '' : 'admin@enlace.cl')
  const [password, setPassword] = useState(isCloudSupabaseConfigured ? '' : 'admin123')
  const [showPass, setShowPass] = useState(false)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      await apiPost('/api/auth/login', { email, password })
      nav('/admin')
    } catch {
      setErr('Correo o contraseña incorrectos. Verifica tus datos.')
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
      <div className="card" style={{ width: '100%', maxWidth: 400, padding: '32px 26px' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src="/logo-icon.svg" alt="Enlace Pastelería Pro" style={{ width: 78, height: 78, marginBottom: 10 }} />
          <div style={{ fontSize: 23, fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            ENLACE <span style={{ color: 'var(--accent)' }}>PASTELERÍA</span>
          </div>
          <div style={{ display: 'inline-block', marginTop: 4 }} className="badge badge-accent">
            PANADERÍA & REPOSTERÍA PRO
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>
            Adiós al cuaderno y la calculadora: tus recetas, costos reales y precios en segundos.
          </p>
        </div>

        {err && (
          <div style={{
            background: 'var(--red-subtle)',
            color: 'var(--red)',
            padding: '10px 13px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 16,
          }}>
            ⚠️ {err}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="field-label">Correo electrónico</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="tu@correo.cl"
            />
          </div>

          <div>
            <label className="field-label">Contraseña</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ paddingRight: 44 }}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{
                  position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', fontSize: 16,
                }}
              >
                {showPass ? '🙈' : '👁'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', padding: 14, marginTop: 4 }}>
            {loading ? 'Ingresando...' : 'Entrar a mi Taller →'}
          </button>
        </form>

        <div style={{
          marginTop: 16, padding: '10px 12px', borderRadius: 10,
          background: 'var(--bg-soft)', fontSize: 12, color: 'var(--muted)', textAlign: 'center',
        }}>
          {isCloudSupabaseConfigured
            ? '☁️ Sincronización en línea activa: usa el mismo correo en tus 2 teléfonos para ver tus recetas al instante.'
            : <>💡 Cuenta demo rápida: <strong>admin@enlace.cl</strong> / <strong>admin123</strong> (o crea tu cuenta gratis abajo)</>}
        </div>

        <div style={{ textAlign: 'center', marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>¿Nuevo emprendimiento? </span>
          <button
            type="button"
            onClick={() => nav('/admin/register')}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 800, fontSize: 13 }}
          >
            Crear mi cuenta gratis
          </button>
        </div>
      </div>
    </div>
  )
}
