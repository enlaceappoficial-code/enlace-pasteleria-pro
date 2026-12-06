import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiGet, apiPost, apiPatch, apiDelete } from '../../lib/api'
import { clp, cleanPhoneForWa } from '../../lib/format'

export default function Presupuestos() {
  const { shop } = useOutletContext()
  const [recipes, setRecipes] = useState([])
  const [quotes, setQuotes] = useState([])

  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('+569')
  const [eventDate, setEventDate] = useState('')
  const [lines, setLines] = useState([])
  const [selectedRecipeId, setSelectedRecipeId] = useState('')
  const [selectedQty, setSelectedQty] = useState(1)
  const [extraDecor, setExtraDecor] = useState(0)
  const [deliveryFee, setDeliveryFee] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [depositPct, setDepositPct] = useState(50)
  const [notes, setNotes] = useState('')

  async function load() {
    const [rRec, rQuo] = await Promise.all([apiGet('/api/recipes'), apiGet('/api/quotes')])
    const list = rRec.recipes || []
    setRecipes(list)
    if (list.length > 0 && !selectedRecipeId) setSelectedRecipeId(list[0].id)
    setQuotes(rQuo.quotes || [])
  }

  useEffect(() => { load() }, [])

  function addRecipeLine() {
    const rec = recipes.find((r) => r.id === selectedRecipeId)
    if (!rec) return
    setLines((prev) => [
      ...prev,
      {
        recipeId: rec.id,
        name: `${rec.name} (${rec.yieldQty} ${rec.yieldUnit})`,
        qty: Number(selectedQty) || 1,
        unitLabel: 'tanda',
        unitCost: rec.costing.breakdown.totalCost,
        unitPrice: rec.costing.pricing.activeSalePrice,
      },
    ])
  }

  const subtotal = lines.reduce((acc, l) => acc + l.unitPrice * l.qty, 0)
  const totalCost = lines.reduce((acc, l) => acc + l.unitCost * l.qty, 0)
  const finalTotal = Math.max(0, Math.round(subtotal + Number(extraDecor || 0) + Number(deliveryFee || 0) - Number(discount || 0)))
  const depositAmount = Math.round(finalTotal * (Number(depositPct || 50) / 100))

  async function saveQuote(e) {
    e.preventDefault()
    if (!clientName || lines.length === 0) {
      alert('Ingresa el nombre del cliente y agrega al menos un producto.')
      return
    }
    const res = await apiPost('/api/quotes', {
      clientName,
      clientPhone,
      eventDate,
      items: lines,
      extraDecor: Number(extraDecor) || 0,
      deliveryFee: Number(deliveryFee) || 0,
      discount: Number(discount) || 0,
      depositPct: Number(depositPct) || 50,
      notes,
    })
    setClientName('')
    setLines([])
    setExtraDecor(0)
    setDeliveryFee(0)
    setDiscount(0)
    setNotes('')
    await load()
    sendQuoteWhatsApp(res.quote)
  }

  function sendQuoteWhatsApp(q) {
    const itemLines = (q.items || []).map((i) => `• ${i.qty}x ${i.name}: *${clp(i.unitPrice * i.qty)}*`).join('\n')
    const extras = []
    if (q.extraDecor > 0) extras.push(`✨ Decoración / Topper especial: ${clp(q.extraDecor)}`)
    if (q.deliveryFee > 0) extras.push(`🚗 Despacho a domicilio: ${clp(q.deliveryFee)}`)
    if (q.discount > 0) extras.push(`🎁 Descuento especial: -${clp(q.discount)}`)
    const dep = Math.round(q.totalPrice * ((q.depositPct || 50) / 100))

    const bankBlock = shop?.bankName
      ? `\n\n🏦 *Datos para abono (${q.depositPct}% = ${clp(dep)}):*\n${shop.bankName} · ${shop.bankAccountType || ''}\nCuenta: ${shop.bankAccountNumber || ''}\nRUT: ${shop.bankRut || ''}\nNombre: ${shop.bankOwnerName || shop.name}`
      : `\n\n📌 *Reserva con abono del ${q.depositPct}%:* ${clp(dep)}`

    const msg = `🧁 *PRESUPUESTO - ${shop?.name || 'Pastelería Artesanal'}*\nHola *${q.clientName}*, aquí tienes el detalle de tu pedido${q.eventDate ? ` para el ${q.eventDate}` : ''}:\n\n${itemLines}${extras.length ? '\n' + extras.join('\n') : ''}\n\n💰 *TOTAL PEDIDO: ${clp(q.totalPrice)}*${bankBlock}${q.notes ? `\n\n📝 Notas: ${q.notes}` : ''}`
    const phone = cleanPhoneForWa(q.clientPhone)
    window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  async function updateStatus(id, status) {
    await apiPatch(`/api/quotes/${id}`, { status })
    await load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>📋 Cotizador de Pedidos y Tortas a Pedido</h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
          Arma presupuestos profesionales con tus recetas, suma decoración/envío y envíalo listo con seña del 50% por WhatsApp.
        </p>
      </div>

      <div className="grid-2">
        <form onSubmit={saveQuote} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800 }}>➕ Nuevo Presupuesto</h2>
          <div className="grid-3">
            <div>
              <label className="field-label">Nombre Clienta/e</label>
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ej: Sra. Patricia" required />
            </div>
            <div>
              <label className="field-label">WhatsApp Cliente</label>
              <input value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="+569..." />
            </div>
            <div>
              <label className="field-label">Fecha Entrega</label>
              <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </div>
          </div>

          <div style={{ background: 'var(--card-2)', padding: 12, borderRadius: 12, border: '1px solid var(--border)' }}>
            <label className="field-label">Agregar receta del catálogo</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 78px auto', gap: 6 }}>
              <select value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)}>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({clp(r.costing.pricing.activeSalePrice)})
                  </option>
                ))}
              </select>
              <input type="number" step="0.5" min="0.5" value={selectedQty} onChange={(e) => setSelectedQty(e.target.value)} />
              <button type="button" className="btn-primary" onClick={addRecipeLine}>Agregar</button>
            </div>

            {lines.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {lines.map((l, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, padding: '6px 8px', background: 'var(--card)', borderRadius: 8 }}>
                    <span><strong>{l.qty}x</strong> {l.name}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{clp(l.unitPrice * l.qty)}</strong>
                      <button type="button" onClick={() => setLines(lines.filter((_, i) => i !== idx))} style={{ border: 'none', background: 'none', color: 'var(--red)' }}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid-3">
            <div>
              <label className="field-label">Extra Decoración / Topper ($)</label>
              <input type="number" value={extraDecor} onChange={(e) => setExtraDecor(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Despacho / Delivery ($)</label>
              <input type="number" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
            </div>
            <div>
              <label className="field-label">% Abono / Seña</label>
              <input type="number" value={depositPct} onChange={(e) => setDepositPct(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="field-label">Dedicatoria / Notas del pedido</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: Escribir Feliz Cumpleaños Sofía en chocolate blanco" />
          </div>

          <div style={{
            background: 'var(--accent-subtle)', border: '1px solid var(--border-strong)',
            borderRadius: 12, padding: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Costo interno: {clp(totalCost)} · Ganancia: <strong>{clp(finalTotal - totalCost)}</strong></div>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>Abono ({depositPct}%): {clp(depositAmount)}</div>
            </div>
            <div style={{ fontSize: 23, fontWeight: 900, color: 'var(--accent)' }}>{clp(finalTotal)}</div>
          </div>

          <button type="submit" className="btn-primary" style={{ background: '#16A34A', color: '#fff' }}>
            💾 Guardar y Enviar Presupuesto por WhatsApp
          </button>
        </form>

        {/* HISTORIAL DE COTIZACIONES */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800 }}>📂 Pedidos y Presupuestos Recientes</h2>
          {quotes.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>Aún no has enviado presupuestos.</p>
          ) : (
            quotes.map((q) => (
              <div key={q.id} style={{ padding: 12, borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ fontSize: 14.5 }}>{q.clientName}</strong>
                    {q.eventDate && <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 8 }}>📅 {q.eventDate}</span>}
                  </div>
                  <span className={`badge ${q.status === 'ENTREGADO' ? 'badge-green' : 'badge-accent'}`}>{q.status}</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {(q.items || []).map((i) => `${i.qty}x ${i.name}`).join(' · ')}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 16, color: 'var(--accent)' }}>{clp(q.totalPrice)}</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn-secondary" style={{ fontSize: 11.5, padding: '6px 10px' }} onClick={() => sendQuoteWhatsApp(q)}>📲 Reenviar WA</button>
                    {q.status !== 'ENTREGADO' && (
                      <button type="button" className="btn-primary" style={{ fontSize: 11.5, padding: '6px 10px' }} onClick={() => updateStatus(q.id, 'ENTREGADO')}>
                        ✅ Marcar Entregado
                      </button>
                    )}
                    <button type="button" className="btn-secondary" style={{ fontSize: 11.5, padding: '6px 9px', color: 'var(--red)' }} onClick={() => apiDelete(`/api/quotes/${q.id}`).then(load)}>🗑️</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
