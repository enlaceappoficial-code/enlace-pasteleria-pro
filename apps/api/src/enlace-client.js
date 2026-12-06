require("dotenv").config();

const SUPABASE_URL = (process.env.SUPABASE_URL || "https://mlvzcipnjtcjabyoprrl.supabase.co").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const ENLACE_API_URL = process.env.ENLACE_API_URL || `${SUPABASE_URL}/functions/v1/enlace-api`;
const ENLACE_VINCULAR_URL = process.env.ENLACE_VINCULAR_URL || `${SUPABASE_URL}/functions/v1/enlace-vincular`;
const APP_SLUG = process.env.APP_SLUG || "pasteleria";

function buildHeaders() {
  const headers = { "Content-Type": "application/json" };
  if (SUPABASE_ANON_KEY) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

/**
 * Envía uno de los 5 eventos estándar del ecosistema a la Edge Function enlace-api:
 * disponibilidad | publicar-foto | publicar-oferta | sync-catalogo | trabajo-completado
 */
async function enlaceCall(action, token, data = {}) {
  if (!token || !ENLACE_API_URL) return null;
  try {
    const res = await fetch(ENLACE_API_URL, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ action, token, data }),
    });
    if (res.ok) {
      return await res.json().catch(() => ({ ok: true }));
    }
    const err = await res.json().catch(() => ({}));
    console.warn(`[Enlace] ${action} respondió ${res.status}:`, err);
  } catch (e) {
    console.warn(`[Enlace] ${action} falló silenciosamente:`, e.message);
  }
  return null;
}

/**
 * Verifica el código temporal de 6 dígitos generado en Red Social Enlace
 * y obtiene el token_app permanente para este taller de pastelería/panadería.
 */
async function enlaceVincular(identificador, codigo) {
  if (!ENLACE_VINCULAR_URL) return null;
  try {
    const res = await fetch(ENLACE_VINCULAR_URL, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({
        telefono: identificador,
        profile_id: identificador,
        codigo,
        app_slug: APP_SLUG,
      }),
    });
    return await res.json().catch(() => null);
  } catch (e) {
    console.warn("[Enlace] vincular falló:", e.message);
    return null;
  }
}

module.exports = { enlaceCall, enlaceVincular, APP_SLUG };
