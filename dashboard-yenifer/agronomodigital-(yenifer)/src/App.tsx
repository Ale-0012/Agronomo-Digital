
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard";
import Catalog from "./pages/Catalogo";
import ProductDetails from "./pages/ProductDetails";
import Prices from "./pages/Prices";
import Trends from "./pages/Trends";
import Aptitud from "./pages/Aptitud";
import Login from "./pages/Login";
import Proyeccion from "./pages/Proyeccion";
import RequireAuth from "./components/RequireAuth";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/catalogo" element={<Catalog />} />
            <Route path="/precios" element={<Prices />} />
            <Route path="/proyeccion-costos" element={<Proyeccion />} />
            <Route path="/insumos" element={<Navigate to="/proyeccion-costos" replace />} />
            <Route path="/estimaciones" element={<Navigate to="/proyeccion-costos" replace />} />
            <Route path="/tendencias" element={<Trends />} />
            <Route path="/comparativa" element={<Aptitud />} />
            <Route path="/catalogo/productos/:productId" element={<ProductDetails />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
