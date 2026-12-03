import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Header } from "./components/Header";
import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Wishlist from "./pages/Wishlist";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import Admin from "./pages/Admin";
import Login from "./pages/Login";
import Register from "./pages/Register";

function AppShell() {
  const { user, logout } = useAuth();
  return (
    <>
      <Header user={user} onLogout={logout} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Routes>
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong style={{ fontSize: "1.2rem", letterSpacing: "0.05em" }}>
              ALIS COSMETIX
            </strong>
            <p style={{ opacity: 0.85, marginTop: "8px" }}>
              متجر مستحضرات التجميل والعناية بالبشرة والشعر — الأردن.
            </p>
          </div>
          <div>
            <strong>روابط سريعة</strong>
            <div style={{ display: "grid", gap: "6px", marginTop: "8px" }}>
              <Link to="/">الرئيسية</Link>
              <Link to="/products">المتجر</Link>
              <Link to="/cart">سلة التسوق</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          © 2026 ALIS COSMETIX — جميع الحقوق محفوظة (نسخة تدريبية).
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
