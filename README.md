# 🧁 Enlace Pastelería & Panadería Pro (PWA + Supabase Cloud Sync)

Aplicación vertical oficial del **Ecosistema Enlace** diseñada para emprendimientos de **panadería, pastelería y repostería artesanal**. Funciona como **PWA instalable en múltiples teléfonos sincronizados en línea con Supabase** (sin necesitar servidor intermedio en Render).

---

## ☁️ Despliegue en Línea Multi-Teléfono (Supabase + Cloudflare Pages)

Con esta arquitectura, cualquier usuario inicia sesión con su correo y contraseña en **2 o más teléfonos** y ve sus recetas, insumos, gastos de luz/horno, presupuestos y lista de compras sincronizados en tiempo real:

### Paso 1: Crear tablas en Supabase (1 minuto)
1. Abre tu proyecto en [Supabase](https://supabase.com) (puedes usar un proyecto nuevo gratuito o tu proyecto actual de Enlace; todas las tablas usan el prefijo `pasteleria_` para no chocar con ninguna tabla existente).
2. Ve a **SQL Editor → New Query**, pega el contenido completo de [`supabase/schema_pasteleria_pro.sql`](./supabase/schema_pasteleria_pro.sql) y presiona **Run**.
3. En **Authentication → Providers → Email**, desactiva *"Confirm email"* para que al crear cuenta ingresen de inmediato.
4. *(Opcional para refresco instantáneo entre 2 teléfonos abiertos a la vez)*: En **Database → Publications → supabase_realtime**, activa las tablas `pasteleria_recipes`, `pasteleria_ingredients` y `pasteleria_shops`.

### Paso 2: Publicar en Cloudflare Pages (`pasteleria.redenlace.cl`)
1. En Cloudflare → **Workers & Pages → Create → Pages → Connect to Git** → elige `enlaceappoficial-code/enlace-pasteleria-pro`.
2. **Build command:** `npm run build`
3. **Build output directory:** `apps/web/dist`
4. En **Settings → Environment Variables**, agrega:
   - `VITE_SUPABASE_URL` = URL de tu proyecto Supabase (`https://xxxx.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` = Tu clave pública `anon public` de Supabase
5. En **Custom domains**, agrega `pasteleria.redenlace.cl`.

---

## 💻 Desarrollo Local

Si tienes `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `apps/web/.env`, basta con correr `npm run dev:web`. Si no defines variables de Supabase, la app usa automáticamente el servidor local de respaldo (`Express + SQLite`):

```bash
npm install
npm run dev
```
