export function clp(value) {
  const n = Math.round(Number(value) || 0)
  return '$' + n.toLocaleString('es-CL')
}

export function cleanPhoneForWa(phone) {
  const digits = String(phone || '').replace(/\D+/g, '')
  if (!digits) return ''
  if (digits.startsWith('56')) return digits
  if (digits.length === 9 && digits.startsWith('9')) return '56' + digits
  return digits
}

/**
 * Comprime una foto tomada desde la cámara del celular o galería
 * para guardarla rápido y usarla en Instagram / Red Enlace.
 */
export function compressImageFile(file, maxSize = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = (ev) => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        let { width, height } = img
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width)
          width = maxSize
        } else if (height >= width && height > maxSize) {
          width = Math.round((width * maxSize) / height)
          height = maxSize
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  })
}

export const INGREDIENT_CATEGORIES = [
  { id: 'secos', label: '🌾 Harinas, Azúcares y Secos' },
  { id: 'lacteos_huevos', label: '🥚 Lácteos, Cremas y Huevos' },
  { id: 'frutas_rellenos', label: '🍓 Manjar, Frutas y Rellenos' },
  { id: 'chocolates', label: '🍫 Chocolates y Coberturas' },
  { id: 'panaderia', label: '🥖 Levaduras, Grasas y Panadería' },
  { id: 'empaque', label: '🎁 Cajas, Bandejas, Bolsas y Cintas' },
  { id: 'otros', label: '✨ Esencias, Colorantes y Otros' },
]

export const EXPENSE_CATEGORIES = [
  { id: 'luz', label: '💡 Electricidad (Luz base)' },
  { id: 'gas', label: '🔥 Gas licuado / Cañería' },
  { id: 'agua', label: '💧 Agua potable y limpieza' },
  { id: 'internet', label: '📱 Internet / Plan Celular Ventas' },
  { id: 'arriendo', label: '🏠 Arriendo / Taller / Contribuciones' },
  { id: 'permisos', label: '📋 Patente / Resolución Sanitaria / SII' },
  { id: 'otros', label: '🧴 Insumos aseo, transporte y otros' },
]

export const RECIPE_CATEGORIES = [
  'Tortas y Pasteles',
  'Tartas, Pies y Kuchen',
  'Panadería Tradicional',
  'Bollería y Masas Dulces',
  'Cupcakes, Queques y Galletas',
  'Cóctel Salado y Empanadas',
  'Postres en Vaso / Mesas Dulces',
]
