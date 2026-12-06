# 🧁 Enlace Pastelería & Panadería Pro (PWA)

Aplicación vertical oficial del **Ecosistema Enlace** diseñada para emprendimientos de **panadería, pastelería y repostería artesanal**. Elimina el cuaderno y la calculadora registrando insumos, maquinaria, servicios básicos y recetas escalables, proponiendo precios rentables y convirtiendo cada receta en contenido promocional para **Instagram, WhatsApp y Red Social Enlace**.

---

## ✨ Características Principales

1. **Multiusuario Real (Multi-Taller):** Cualquier emprendedora o panadero puede crear su propia cuenta (`/admin/register`) con su link único (`/b/su-marca`), precargando opcionalmente el kit chileno de insumos y recetas base.
2. **Identificación Completa de Costos (`/admin/costos`):**
   - **Insumos y Envases:** Conversión automática (`kg`→`g`, `L`→`ml`, `un`), % merma y control de stock en despensa.
   - **Maquinaria y Cocción:** Cálculo por hora de hornos eléctricos (`kW × tarifa kWh`), hornos a gas y batidoras, incluyendo desgaste/reposición del equipo.
   - **Servicios Básicos y Mano de Obra:** Prorrateo automático de luz base, agua, gas, internet/arriendo + sueldo por hora de la emprendedora.
3. **Recetario Escalable + Propuesta de Precio (`/admin/recetas`):**
   - Guarda materiales, empaques, minutos de horno y el paso a paso.
   - **Escalador en vivo:** Ajusta por multiplicador (`0.5×`, `1.5×`, `2×`, `3×`) o por cantidad exacta de porciones/unidades deseadas, con opción de guardar la variante.
   - **3 Propuestas de Venta:** *Mayorista*, *Precio Ideal Sugerido* y *Premium*, mostrando cuánto queda realmente en casa (sueldo + ganancia neta).
4. **Lista de Compras sin Olvidar Nada (`/admin/compras`):**
   - Selecciona qué recetas hornearás y cuántas tandas; consolida todos los gramos/unidades, descuenta tu despensa, calcula cuántos paquetes comprar en el súper y envía la lista a WhatsApp.
5. **Difusión en Instagram, WhatsApp y Red Social Enlace:**
   - Genera afiches PNG `1080×1350` con foto, ingredientes, forma de hacer y marca del negocio (**ocultando siempre tus costos internos**).
   - Páginas públicas sin login: Vitrina de ventas (`/b/:slug`) y Receta interactiva (`/r/:slug/:recipeId`) con botón de encargo directo al WhatsApp del negocio.
   - Integración estándar **Ecosistema Enlace v2.0** (`EnlaceOutbox` + Edge Functions `enlace-vincular` y `enlace-api`).
6. **PWA Instalable:** `manifest.json`, Service Worker `sw.js` con respaldo offline y banner de instalación para Android/iPhone/PC.

---

## 🚀 Cómo Ejecutar en Desarrollo

```bash
cd enlace-pasteleria-pro
npm install
npm run dev
```

- **Frontend PWA:** `http://localhost:5197`
- **Backend API:** `http://localhost:5194`
- **Cuenta Demo Precargada:** `admin@enlace.cl` / `admin123` (Vitrina pública: `/b/dulce-hogar`)
