import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Cart from "./pages/Cart";
import Admin from "./pages/Admin";

function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header style={{ padding: "16px 24px", background: "#4b2639", color: "#fdfaf9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
        <Link to="/" style={{ color: "#fdfaf9", fontWeight: "bold", textDecoration: "none" }}>
          ALIS COSMETIX
        </Link>
        <Link to="/products" style={{ color: "#fdfaf9", textDecoration: "none" }}>
          Products
        </Link>
        <Link to="/cart" style={{ color: "#fdfaf9", textDecoration: "none" }}>
          Cart
        </Link>
        {user?.role === "admin" && (
          <Link to="/admin" style={{ color: "#ffd166", fontWeight: "bold", textDecoration: "none" }}>
            Admin
          </Link>
        )}
      </div>

      <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
        {user ? (
          <>
            <span>Hi, {user.fullName}</span>
            <button onClick={logout} style={{ padding: "6px 12px", borderRadius: "4px", border: "none", cursor: "pointer" }}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" style={{ color: "#fdfaf9", textDecoration: "none" }}>Login</Link>
            <Link to="/register" style={{ color: "#fdfaf9", textDecoration: "none" }}>Register</Link>
          </>
        )}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main style={{ padding: "24px", maxWidth: "1100px", margin: "0 auto" }}>
          <Routes>
            <Route path="/" element={<Products />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:id" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}