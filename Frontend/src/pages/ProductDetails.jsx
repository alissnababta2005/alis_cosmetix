import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProductDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [adding, setAdding] = useState(false);

  // حالة التقييمات
  const [reviewData, setReviewData] = useState({ reviews: [], average: 0, count: 0 });
  const [rating, setRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revFeedback, setRevFeedback] = useState("");

  const loadReviews = () => {
    api(`/products/${id}/reviews`)
      .then(setReviewData)
      .catch(() => {});
  };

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

    loadReviews();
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

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setRevFeedback("");
    try {
      await api(`/products/${id}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, title: revTitle, body: revBody }),
      });
      setRevTitle("");
      setRevBody("");
      setRevFeedback("شكرًا لكِ! تم نشر تقييمك بنجاح.");
      loadReviews();
    } catch (err) {
      setRevFeedback(err.message);
    }
  };

  return (
    <main id="main-content" className="container">
      <nav aria-label="مسار التنقل" style={{ marginBottom: "18px", color: "var(--alis-muted)", fontSize: "0.95rem" }}>
        <Link to="/">الرئيسية</Link> / <Link to="/products">المتجر</Link> /{" "}
        <strong style={{ color: "var(--alis-plum)" }}>{product.name}</strong>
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
          <h1 style={{ margin: 0, color: "var(--alis-plum)" }}>{product.name}</h1>
          {reviewData.count > 0 && (
            <p style={{ margin: 0, color: "var(--alis-gold)", fontWeight: 700 }}>
              ★ {reviewData.average} / 5 ({reviewData.count} تقييم)
            </p>
          )}
          <p style={{ color: "var(--alis-muted)", margin: 0 }}>{product.description}</p>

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
            <p role="status" style={{ fontWeight: "bold", color: "var(--alis-plum)" }}>
              {statusMsg}
            </p>
          )}
        </div>
      </div>

      {/* قسم التقييمات والمراجعات الموثقة */}
      <section style={{ marginTop: "56px", paddingTop: "32px", borderTop: "1px solid var(--alis-border)" }}>
        <h2 style={{ color: "var(--alis-plum)" }}>تقييمات العملاء ({reviewData.count})</h2>

        {user ? (
          <form
            onSubmit={handleReviewSubmit}
            style={{
              background: "var(--surface)",
              border: "1px solid var(--alis-border)",
              borderRadius: "18px",
              padding: "20px",
              marginBottom: "24px",
              display: "grid",
              gap: "12px",
              maxWidth: "520px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "1.1rem" }}>أضيفي تقييمك (للمشترين المؤكدين)</h3>
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              <option value={5}>★★★★★ (5 - ممتاز)</option>
              <option value={4}>★★★★☆ (4 - جيد جدًا)</option>
              <option value={3}>★★★☆☆ (3 - جيد)</option>
              <option value={2}>★★☆☆☆ (2 - مقبول)</option>
              <option value={1}>★☆☆☆☆ (1 - ضعيف)</option>
            </select>
            <input
              type="text"
              placeholder="عنوان مختصر للتقييم"
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              required
            />
            <textarea
              placeholder="اكتبي تجربتك مع المنتج..."
              value={revBody}
              onChange={(e) => setRevBody(e.target.value)}
              rows={3}
              required
              style={{ padding: "10px", borderRadius: "12px", border: "1px solid var(--alis-border)" }}
            />
            <button type="submit" className="button">
              نشر التقييم
            </button>
            {revFeedback && (
              <p role="status" style={{ margin: 0, fontWeight: 700, color: "var(--alis-plum)" }}>
                {revFeedback}
              </p>
            )}
          </form>
        ) : (
          <p style={{ color: "var(--alis-muted)" }}>
            <Link to="/login" style={{ color: "var(--alis-plum)", fontWeight: 700 }}>
              سجّلي الدخول
            </Link>{" "}
            لإضافة تقييم بعد استلام طلبك.
          </p>
        )}

        <div style={{ display: "grid", gap: "12px" }}>
          {reviewData.reviews.length === 0 ? (
            <p style={{ color: "var(--alis-muted)" }}>لا توجد تقييمات لهذا المنتج بعد.</p>
          ) : (
            reviewData.reviews.map((r) => (
              <div
                key={r.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--alis-border)",
                  borderRadius: "14px",
                  padding: "16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <strong>{r.title}</strong>
                  <span style={{ color: "var(--alis-gold)", fontWeight: 700 }}>
                    {"★".repeat(r.rating)}
                  </span>
                </div>
                <p style={{ margin: "0 0 8px", color: "var(--alis-ink)" }}>{r.body}</p>
                <small style={{ color: "var(--alis-muted)" }}>بواسطة: {r.authorName}</small>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}