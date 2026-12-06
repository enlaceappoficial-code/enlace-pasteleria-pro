import { clp } from './format'

function wrapLines(ctx, text, maxWidth, maxLines = 6) {
  const paragraphs = String(text || '').split('\n').filter(Boolean)
  const lines = []
  for (const p of paragraphs) {
    const words = p.split(/\s+/)
    let line = ''
    for (const w of words) {
      const test = line ? `${line} ${w}` : w
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line)
        line = w
        if (lines.length >= maxLines) return lines
      } else {
        line = test
      }
    }
    if (line) {
      lines.push(line)
      if (lines.length >= maxLines) return lines
    }
  }
  return lines
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Genera una imagen PNG editorial 1080x1350 lista para Instagram Post / Historia / WhatsApp
 * con foto, ingredientes ajustados, preparación resumida y promoción del negocio (sin costos internos).
 */
export async function renderInstagramRecipeCard({ recipe, shop, showPrice = true }) {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Fondo crema cálido editorial
  const bgGrad = ctx.createLinearGradient(0, 0, W, H)
  bgGrad.addColorStop(0, '#FFFBF5')
  bgGrad.addColorStop(1, '#F8EBD8')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Franja superior corporativa
  ctx.fillStyle = '#071A3A'
  ctx.fillRect(0, 0, W, 92)
  ctx.fillStyle = '#F5A020'
  ctx.font = '800 24px system-ui, sans-serif'
  ctx.fillText(`🧁 RECETA ARTESANAL · ${(shop?.name || 'PASTELERÍA PRO').toUpperCase()}`, 54, 56)

  // Foto principal redondeada
  const photo = await loadImg(recipe.photoUrl)
  ctx.save()
  roundRect(ctx, 54, 122, W - 108, 430, 32)
  ctx.clip()
  if (photo) {
    const scale = Math.max((W - 108) / photo.width, 430 / photo.height)
    const dw = photo.width * scale
    const dh = photo.height * scale
    ctx.drawImage(photo, 54 + (W - 108 - dw) / 2, 122 + (430 - dh) / 2, dw, dh)
  } else {
    ctx.fillStyle = '#D97706'
    ctx.fillRect(54, 122, W - 108, 430)
  }
  ctx.restore()

  // Etiqueta rendimiento sobre foto
  ctx.fillStyle = 'rgba(7, 26, 58, 0.88)'
  roundRect(ctx, 82, 480, 390, 52, 26)
  ctx.fill()
  ctx.fillStyle = '#FFF'
  ctx.font = '700 22px system-ui, sans-serif'
  const yieldVal = recipe.costing?.scaledYieldQty || recipe.yieldQty
  ctx.fillText(`Rinde ${yieldVal} ${recipe.yieldUnit} · ⏱ ${(recipe.prepMinutes || 30) + (recipe.bakeMinutes || 20)} min`, 106, 514)

  // Título de la receta
  ctx.fillStyle = '#291D12'
  ctx.font = '800 44px system-ui, sans-serif'
  const titleLines = wrapLines(ctx, recipe.name, W - 108, 2)
  let y = 612
  for (const tl of titleLines) {
    ctx.fillText(tl, 54, y)
    y += 50
  }

  if (recipe.description) {
    ctx.fillStyle = '#786452'
    ctx.font = '500 23px system-ui, sans-serif'
    const descLines = wrapLines(ctx, recipe.description, W - 108, 2)
    for (const dl of descLines) {
      ctx.fillText(dl, 54, y + 4)
      y += 32
    }
  }

  const columnsTop = Math.max(y + 18, 720)
  const boxH = 445

  // Columna Izquierda: Ingredientes (sin empaques ni precios internos)
  ctx.fillStyle = '#FFFFFF'
  roundRect(ctx, 54, columnsTop, 465, boxH, 24)
  ctx.fill()
  ctx.strokeStyle = '#EADBC8'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#D97706'
  ctx.font = '800 25px system-ui, sans-serif'
  ctx.fillText('🥣 INGREDIENTES', 82, columnsTop + 46)

  ctx.fillStyle = '#291D12'
  ctx.font = '600 21px system-ui, sans-serif'
  const foodItems = (recipe.costing?.items || []).filter((i) => !i.isPackaging).slice(0, 10)
  let iy = columnsTop + 88
  for (const it of foodItems) {
    const line = `• ${it.scaledQuantity} ${it.unit} ${it.ingredientName}`
    ctx.fillText(line.slice(0, 36), 82, iy)
    iy += 34
  }

  // Columna Derecha: Cómo hacerla
  ctx.fillStyle = '#FFFFFF'
  roundRect(ctx, 545, columnsTop, 481, boxH, 24)
  ctx.fill()
  ctx.strokeStyle = '#EADBC8'
  ctx.stroke()

  ctx.fillStyle = '#D97706'
  ctx.font = '800 25px system-ui, sans-serif'
  ctx.fillText('👩‍🍳 PREPARACIÓN', 573, columnsTop + 46)

  ctx.fillStyle = '#3E2C1C'
  ctx.font = '500 20px system-ui, sans-serif'
  const stepLines = wrapLines(ctx, recipe.stepsText || 'Mezclar ingredientes con cariño, hornear y disfrutar recién hecho.', 425, 11)
  let sy = columnsTop + 86
  for (const sl of stepLines) {
    ctx.fillText(sl, 573, sy)
    sy += 31
  }

  // Barra inferior promocional
  ctx.fillStyle = '#071A3A'
  roundRect(ctx, 54, 1192, W - 108, 118, 26)
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 27px system-ui, sans-serif'
  ctx.fillText(shop?.name || 'Mi Pastelería Artesanal', 84, 1242)

  ctx.fillStyle = '#CBD5E1'
  ctx.font = '600 21px system-ui, sans-serif'
  const contactParts = [shop?.instagram, shop?.phone, shop?.city].filter(Boolean).join('  ·  ')
  ctx.fillText(contactParts || 'Disponible en Red Social Enlace', 84, 1282)

  if (showPrice && recipe.costing?.pricing?.activeSalePrice) {
    ctx.fillStyle = '#F5A020'
    roundRect(ctx, W - 360, 1214, 278, 74, 20)
    ctx.fill()
    ctx.fillStyle = '#071A3A'
    ctx.font = '800 18px system-ui, sans-serif'
    ctx.fillText('ENCÁRGALA LISTA POR', W - 335, 1242)
    ctx.font = '900 30px system-ui, sans-serif'
    ctx.fillText(clp(recipe.costing.pricing.activeSalePrice), W - 335, 1276)
  }

  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'))
  return { dataUrl, blob }
}

export async function shareOrDownloadImage({ blob, dataUrl, fileName, title, caption }) {
  const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text: caption })
      return 'shared'
    } catch {
      // Si el usuario cancela, continuamos con descarga opcional
    }
  }
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  return 'downloaded'
}

export function buildWhatsAppRecipeMessage({ recipe, shop, showPrice = true, publicUrl = '' }) {
  const yieldVal = recipe.costing?.scaledYieldQty || recipe.yieldQty
  const ingLines = (recipe.costing?.items || [])
    .filter((i) => !i.isPackaging)
    .map((i) => `• ${i.scaledQuantity} ${i.unit} de ${i.ingredientName}${i.note ? ` (${i.note})` : ''}`)
    .join('\n')

  const parts = [
    `🧁 *${recipe.name}*`,
    `_Por ${shop?.name || 'Pastelería Artesanal'} · Rinde ${yieldVal} ${recipe.yieldUnit}_`,
    recipe.description ? `\n${recipe.description}` : '',
    `\n🥣 *Ingredientes:*\n${ingLines}`,
    recipe.stepsText ? `\n👩‍🍳 *Cómo hacerla:*\n${recipe.stepsText}` : '',
    recipe.tipsText ? `\n💡 *Secreto de taller:* ${recipe.tipsText}` : '',
    showPrice && recipe.costing?.pricing?.activeSalePrice
      ? `\n💛 *¿Te antojaste y la quieres recién horneada?* Encárgala lista por *${clp(recipe.costing.pricing.activeSalePrice)}*`
      : '',
    publicUrl ? `\n🔗 Mira la receta y nuestro catálogo aquí: ${publicUrl}` : '',
  ].filter(Boolean)

  return parts.join('\n')
}
