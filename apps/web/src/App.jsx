import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Login from './pages/admin/Login'
import Register from './pages/admin/Register'
import AdminShell from './pages/admin/AdminShell'
import Dashboard from './pages/admin/Dashboard'
import CostosBase from './pages/admin/CostosBase'
import Recetas from './pages/admin/Recetas'
import Compras from './pages/admin/Compras'
import Presupuestos from './pages/admin/Presupuestos'
import EnlacePage from './pages/admin/Enlace'
import Configuracion from './pages/admin/Configuracion'
import PublicCatalog from './pages/PublicCatalog'
import PublicRecipe from './pages/PublicRecipe'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Vitrina pública de pedidos y Receta compartible para Instagram / WhatsApp */}
        <Route path="/b/:slug" element={<PublicCatalog />} />
        <Route path="/r/:slug/:recipeId" element={<PublicRecipe />} />

        {/* Autenticación Multiusuario */}
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/register" element={<Register />} />

        {/* Panel Principal Emprendedora */}
        <Route path="/admin" element={<AdminShell />}>
          <Route index element={<Dashboard />} />
          <Route path="recetas" element={<Recetas />} />
          <Route path="costos" element={<CostosBase />} />
          <Route path="compras" element={<Compras />} />
          <Route path="presupuestos" element={<Presupuestos />} />
          <Route path="enlace" element={<EnlacePage />} />
          <Route path="configuracion" element={<Configuracion />} />
        </Route>

        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
