import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    api(`/products/${id}`)
      .then((data) => {
        setProduct(data);
        const variants = data.variants ?? [];
        const firstAvailable = variants.find((v) => v.stockQty > 0) ?? variants[0];
        if (firstAvailable) setVariantId(String(firstAvailable.id));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <main id="main-content" className="container">
        <p>جارٍ تحميل تفاصيل المنتج...</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main id="main-content" className="container">
        <div className="state-message" role="alert">
          <h2>تعذر تحميل المنتج</h2>
          <p>{error || "المنتج غير موجود"}</p>
          <Link className="button" to="/products">
            العودة للمنتجات
          </Link>
        </div>
      </main>
    );
  }

  const variants = product.variants ?? [];
  const selectedVariant = variants.find((v) => String(v.id) === String(variantId));
  const outOfStock = !selectedVariant || selectedVariant.stockQty <= 0;

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (outOfStock) return;
    setAdding(true);
    setStatusMsg("");
    try {
      await api("/cart/items", {
        method: "POST",
        body: JSON.stringify({
          variantId: Number(variantId),
          quantity: Number(quantity),
        }),
      });
      setStatusMsg("تمت إضافة المنتج إلى السلة بنجاح.");
    } catch (err) {
      setStatusMsg(`خطأ: ${err.message}`);
    } finally {
      setAdding(false);
    }
  };

  return (
    <main id="main-content" className="container">
      {/* Breadcrumbs (مهمة إضافية للتميز) */}
      <nav aria-label="مسار التنقل" style={{ marginBottom: "18px", color: "var(--muted)", fontSize: "0.95rem" }}>
        <Link to="/">الرئيسية</Link> / <Link to="/products">المنتجات</Link> /{" "}
        <strong style={{ color: "var(--brand-strong)" }}>{product.name}</strong>
      </nav>

      <div className="detail-grid">
        <div>
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} className="detail-image" />
          ) : (
            <div className="detail-image image-placeholder" aria-hidden="true">
              ALIS
            </div>
          )}
        </div>

        <div style={{ display: "grid", gap: "16px" }}>
          <h1 style={{ margin: 0, color: "var(--brand-strong)" }}>{product.name}</h1>
          <p style={{ color: "var(--muted)", margin: 0 }}>{product.description}</p>

          <p className="card-price" style={{ fontSize: "1.4rem", margin: 0 }}>
            {selectedVariant ? formatJOD(selectedVariant.priceFils) : "غير متوفر"}
          </p>

          <form onSubmit={handleAddToCart} style={{ display: "grid", gap: "14px", maxWidth: "380px" }}>
            <div style={{ display: "grid", gap: "6px" }}>
              <label htmlFor="variant-select">اختاري الدرجة / الحجم:</label>
              <select
                id="variant-select"
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shade || v.sizeLabel || v.sku} — {formatJOD(v.priceFils)} (
                    {v.stockQty > 0 ? `متوفر: ${v.stockQty}` : "نفد المخزون"})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gap: "6px" }}>
              <label htmlFor="qty-input">الكمية:</label>
              <input
                id="qty-input"
                type="number"
                min={1}
                max={selectedVariant?.stockQty || 1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={outOfStock}
              />
            </div>

            <button type="submit" className="button" disabled={outOfStock || adding}>
              {outOfStock ? "نفد المخزون" : adding ? "جارٍ الإضافة..." : "أضيفي إلى السلة"}
            </button>
          </form>

          {statusMsg && (
            <p role="status" style={{ fontWeight: "bold", color: "var(--brand-strong)" }}>
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}