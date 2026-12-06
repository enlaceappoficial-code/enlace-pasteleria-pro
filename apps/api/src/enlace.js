const { db, cuid, nowIso } = require("./db");
const { enlaceCall, enlaceVincular } = require("./enlace-client");

async function linkShop({ shopId, identificador, code }) {
  const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(shopId);
  if (!shop) return { ok: false, error: "SHOP_NOT_FOUND" };

  // Modo demostración local si el usuario ingresa código "000000" para probar sin conexión
  if (code === "000000") {
    const demoToken = `demo_enlace_token_${shop.slug}`;
    db.prepare(`
      UPDATE shops
      SET enlaceProfileId = ?, enlaceTokenApp = ?, enlaceDisponible = 1, updatedAt = ?
      WHERE id = ?
    `).run(identificador, demoToken, nowIso(), shopId);
    return { ok: true, demo: true, perfil: { nombre: shop.name } };
  }

  const data = await enlaceVincular(identificador, code);
  if (!data || !data.ok || !data.token_app) {
    return {
      ok: false,
      error: data?.error || "LINK_FAILED",
      detalle: data?.detalle || "Verifica que las Edge Functions estén activas o usa el código 000000 para modo demo local.",
    };
  }

  db.prepare(`
    UPDATE shops
    SET enlaceProfileId = ?, enlaceTokenApp = ?, enlaceDisponible = 1, updatedAt = ?
    WHERE id = ?
  `).run(identificador, data.token_app, nowIso(), shopId);

  return { ok: true, perfil: data.perfil || null };
}

function unlinkShop({ shopId }) {
  db.prepare(`
    UPDATE shops
    SET enlaceTokenApp = NULL, enlaceProfileId = NULL, enlaceDisponible = 0, updatedAt = ?
    WHERE id = ?
  `).run(nowIso(), shopId);
  return { ok: true };
}

function enqueueEvent({ shopId, action, data }) {
  const now = nowIso();
  db.prepare(`
    INSERT INTO enlace_outbox (id, shopId, endpoint, method, body, status, attempts, nextAttemptAt, createdAt, updatedAt)
    VALUES (?, ?, ?, 'POST', ?, 'PENDING', 0, ?, ?, ?)
  `).run(cuid(), shopId, action, JSON.stringify(data || {}), now, now, now);
}

function nextDelayMinutes(attempts) {
  const steps = [1, 5, 15, 60, 180, 720];
  return steps[Math.min(attempts, steps.length - 1)];
}

async function processOutboxOnce({ limit = 10 } = {}) {
  const now = nowIso();
  const pending = db.prepare(`
    SELECT o.*, s.enlaceTokenApp
    FROM enlace_outbox o
    JOIN shops s ON s.id = o.shopId
    WHERE o.status IN ('PENDING', 'FAILED') AND o.nextAttemptAt <= ?
    ORDER BY o.createdAt ASC
    LIMIT ?
  `).all(now, limit);

  for (const item of pending) {
    const token = item.enlaceTokenApp;
    if (!token) {
      const nextTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      db.prepare(`
        UPDATE enlace_outbox
        SET status = 'FAILED', lastError = 'NO_TOKEN', attempts = attempts + 1, nextAttemptAt = ?, updatedAt = ?
        WHERE id = ?
      `).run(nextTime, nowIso(), item.id);
      continue;
    }

    // Si es token de prueba local, marcamos como procesado instantáneamente
    if (String(token).startsWith("demo_enlace_token_")) {
      const stamp = nowIso();
      db.prepare("UPDATE enlace_outbox SET status = 'SENT', lastError = NULL, updatedAt = ? WHERE id = ?").run(stamp, item.id);
      db.prepare("UPDATE shops SET enlaceLastSyncAt = ?, updatedAt = ? WHERE id = ?").run(stamp, stamp, item.shopId);
      continue;
    }

    let payload = {};
    try {
      payload = JSON.parse(item.body || "{}");
    } catch {
      payload = {};
    }

    const res = await enlaceCall(item.endpoint, token, payload);
    if (res) {
      const stamp = nowIso();
      db.prepare("UPDATE enlace_outbox SET status = 'SENT', lastError = NULL, updatedAt = ? WHERE id = ?").run(stamp, item.id);
      db.prepare("UPDATE shops SET enlaceLastSyncAt = ?, updatedAt = ? WHERE id = ?").run(stamp, stamp, item.shopId);
    } else {
      const attempts = (Number(item.attempts) || 0) + 1;
      const mins = nextDelayMinutes(attempts);
      const nextTime = new Date(Date.now() + mins * 60 * 1000).toISOString();
      db.prepare(`
        UPDATE enlace_outbox
        SET status = 'FAILED', attempts = ?, lastError = 'EDGE_UNREACHABLE', nextAttemptAt = ?, updatedAt = ?
        WHERE id = ?
      `).run(attempts, nextTime, nowIso(), item.id);
    }
  }
}

module.exports = { linkShop, unlinkShop, enqueueEvent, processOutboxOnce };
