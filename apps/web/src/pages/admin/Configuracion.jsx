import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { apiPatch, apiPost } from '../../lib/api'
import { compressImageFile } from '../../lib/format'

export default function Configuracion() {
  const nav = useNavigate()
  const { shop, reloadShop } = useOutletContext()
  const [form, setForm] = useState({
    name: '', phone: '', instagram: '', city: '', logoUrl: '',
    defaultMarginPct: 50, wholesaleMarginPct: 32, premiumMarginPct: 65, includeVat: false,
    bankName: '', bankAccountType: '', bankAccountNumber: '', bankRut: '', bankOwnerName: '',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (shop) {
      setForm({
        name: shop.name || '',
        phone: shop.phone || '',
        instagram: shop.instagram || '',
        city: shop.city || '',
        logoUrl: shop.logoUrl || '',
        defaultMarginPct: shop.defaultMarginPct ?? 50,
        wholesaleMarginPct: shop.wholesaleMarginPct ?? 32,
        premiumMarginPct: shop.premiumMarginPct ?? 65,
        includeVat: Boolean(shop.includeVat),
        bankName: shop.bankName || '',
        bankAccountType: shop.bankAccountType || 'Cuenta RUT / Vista',
        bankAccountNumber: shop.bankAccountNumber || '',
        bankRut: shop.bankRut || '',
        bankOwnerName: shop.bankOwnerName || '',
      })
    }
  }, [shop])

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const dataUrl = await compressImageFile(file, 360, 0.85)
    setForm((f) => ({ ...f, logoUrl: dataUrl }))
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    await apiPatch('/api/shop', {
      ...form,
      defaultMarginPct: Number(form.defaultMarginPct),
      wholesaleMarginPct: Number(form.wholesaleMarginPct),
      premiumMarginPct: Number(form.premiumMarginPct),
    })
    await reloadShop()
    setSaving(false)
    alert('✅ Configuración guardada con éxito.')
  }

  async function handleLogout() {
    await apiPost('/api/auth/logout', {})
    nav('/admin/login')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>⚙️ Ajustes de Mi Marca y Márgenes</h1>
          <p style={{ fontSize: 13, color: 'var(--muted)' }}>Estos datos aparecen en tus tarjetas de Instagram, WhatsApp y vitrina pública.</p>
        </div>
        <button type="button" className="btn-secondary" style={{ color: 'var(--red)' }} onClick={handleLogout}>
          🚪 Cerrar sesión
        </button>
      </div>

      <form onSubmit={save} className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800 }}>🏪 Identidad del Emprendimiento</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {form.logoUrl ? (
              <img src={form.logoUrl} alt="Logo" style={{ width: 64, height: 64, borderRadius: 14, objectFit: 'cover', border: '1px solid var(--border)' }} />
            ) : (
              <img src="/logo-icon.svg" alt="Logo" style={{ width: 64, height: 64 }} />
            )}
            <label className="btn-secondary" style={{ cursor: 'pointer' }}>
              📷 Subir Logo de mi Marca
              <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
            </label>
          </div>

          <div>
            <label className="field-label">Nombre del negocio</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid-2">
            <div>
              <label className="field-label">WhatsApp de ventas</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+569..." />
            </div>
            <div>
              <label className="field-label">Instagram</label>
              <input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="@..." />
            </div>
          </div>
          <div>
            <label className="field-label">Ciudad / Comuna</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Ej: La Serena, Chile" />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>📈 Porcentajes de Propuesta de Venta</h2>
            <div className="grid-3">
              <div>
                <label className="field-label">Mayorista (%)</label>
                <input type="number" value={form.wholesaleMarginPct} onChange={(e) => setForm({ ...form, wholesaleMarginPct: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Ideal Sugerido (%)</label>
                <input type="number" value={form.defaultMarginPct} onChange={(e) => setForm({ ...form, defaultMarginPct: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Premium (%)</label>
                <input type="number" value={form.premiumMarginPct} onChange={(e) => setForm({ ...form, premiumMarginPct: e.target.value })} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.includeVat} onChange={(e) => setForm({ ...form, includeVat: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--accent)' }} />
              <span>Sumar IVA (19%) automáticamente a los precios sugeridos</span>
            </label>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>🏦 Datos de Transferencia (Para Cotizaciones)</h2>
            <div className="grid-2">
              <div>
                <label className="field-label">Banco</label>
                <input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="Ej: BancoEstado" />
              </div>
              <div>
                <label className="field-label">Tipo de Cuenta</label>
                <input value={form.bankAccountType} onChange={(e) => setForm({ ...form, bankAccountType: e.target.value })} placeholder="Cuenta RUT" />
              </div>
            </div>
            <div className="grid-3">
              <div>
                <label className="field-label">N° Cuenta</label>
                <input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} />
              </div>
              <div>
                <label className="field-label">RUT</label>
                <input value={form.bankRut} onChange={(e) => setForm({ ...form, bankRut: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Titular</label>
                <input value={form.bankOwnerName} onChange={(e) => setForm({ ...form, bankOwnerName: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn-primary" disabled={saving} style={{ marginTop: 4 }}>
              {saving ? 'Guardando...' : '💾 Guardar Ajustes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
