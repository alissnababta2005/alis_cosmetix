import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Wishlist() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWishlist = () => {
    setLoading(true);
    api("/wishlist")
      .then(setItems)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) loadWishlist();
    else setLoading(false);
  }, [user]);

  const handleRemove = async (productId) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
    try {
      await api(`/wishlist/items/${productId}`, { method: "DELETE" });
    } catch {
      loadWishlist();
    }
  };

  if (!user) {
    return (
      <main id="main-content" className="container">
        <div className="state-message">
          <h2>قائمة المفضلة</h2>
          <p>يرجى تسجيل الدخول لعرض وحفظ منتجاتك المفضلة.</p>
          <Link className="button" to="/login">
            تسجيل الدخول
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main id="main-content" className="container">
        <p>جارٍ تحميل المفضلة...</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="container">
      <div className="section-head">
        <h1>قائمة المفضلة ({items.length})</h1>
        <Link to="/products" className="button-outline">
          متابعة التسوق
        </Link>
      </div>

      {error && <p role="alert" style={{ color: "var(--alis-danger)" }}>{error}</p>}

      {items.length === 0 ? (
        <div className="state-message">
          <h2>قائمة مفضلتك فارغة حاليًا</h2>
          <p>احفظي المنتجات التي تعجبك للعودة إليها بسهولة في أي وقت.</p>
          <Link className="button" to="/products">
            استكشفي المتجر
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {items.map((item) => {
            const firstVar = item.variants?.[0];
            return (
              <article key={item.id} className="product-card modern-card">
                <Link to={`/products/${item.productId}`} className="card-media">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} loading="lazy" />
                  ) : (
                    <span className="image-placeholder">ALIS</span>
                  )}
                </Link>
                <div className="card-content">
                  <h3>
                    <Link to={`/products/${item.productId}`}>{item.name}</Link>
                  </h3>
                  <p className="card-price">
                    {firstVar ? formatJOD(firstVar.priceFils) : "غير متوفر"}
                  </p>
                  <div style={{ display: "grid", gap: "8px", marginTop: "auto" }}>
                    {item.isActive ? (
                      <Link className="button" to={`/products/${item.productId}`}>
                        عرض التفاصيل
                      </Link>
                    ) : (
                      <span style={{ color: "var(--alis-danger)", fontWeight: 700 }}>
                        هذا المنتج غير متاح حاليًا
                      </span>
                    )}
                    <button
                      type="button"
                      className="button-outline"
                      onClick={() => handleRemove(item.productId)}
                    >
                      إزالة من المفضلة
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}