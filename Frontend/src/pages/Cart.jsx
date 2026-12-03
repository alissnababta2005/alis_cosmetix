import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Cart() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // حالة الكوبون والتقدير من الخادم
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponErr, setCouponErr] = useState("");

  // بيانات العنوان وإتمام الطلب
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("عمّان");
  const [street, setStreet] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const fetchQuote = async (codeToApply = couponCode) => {
    try {
      setCouponErr("");
      const res = await api("/checkout/quote", {
        method: "POST",
        body: JSON.stringify({ couponCode: codeToApply }),
      });
      setQuote(res);
      setCouponMsg(res.couponMessage || "");
    } catch (err) {
      setCouponMsg("");
      setCouponErr(err.message);
    }
  };

  const loadCart = async () => {
    setLoading(true);
    try {
      const data = await api("/cart");
      setItems(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) {
        await fetchQuote(couponCode);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      setRecipient(user.fullName || "");
      loadCart();
    } else {
      setLoading(false);
    }
  }, [user]);

  const updateQty = async (itemId, newQty) => {
    if (newQty < 1) return;
    try {
      await api(`/cart/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: newQty }),
      });
      loadCart();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeItem = async (itemId) => {
    try {
      await api(`/cart/items/${itemId}`, { method: "DELETE" });
      loadCart();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await api("/orders", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          address: { recipient, phone, city, street },
          couponCode: quote?.couponCode || "",
        }),
      });
      setPlacedOrder(res.order);
      setItems([]);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <main id="main-content" className="container">
        <div className="state-message">
          <h2>سلة التسوق</h2>
          <p>يرجى تسجيل الدخول لإدارة سلتك وإتمام الطلب.</p>
          <Link className="button" to="/login">
            تسجيل الدخول
          </Link>
        </div>
      </main>
    );
  }

  if (placedOrder) {
    return (
      <main id="main-content" className="container">
        <div className="state-message" role="status">
          <h2 style={{ color: "var(--alis-success)" }}>تم استلام طلبك بنجاح!</h2>
          <p>
            رقم الطلب: <strong>#{placedOrder.id}</strong> — الإجمالي النهائي:{" "}
            <strong>{formatJOD(placedOrder.totalFils)}</strong>
          </p>
          <p style={{ color: "var(--alis-muted)" }}>
            الدفع عند الاستلام (نسخة تدريبية). يمكنكِ متابعة حالة الطلب من صفحة طلباتي.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "16px" }}>
            <Link className="button" to="/orders">
              متابعة طلباتي
            </Link>
            <Link className="button-outline" to="/products">
              متابعة التسوق
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main id="main-content" className="container">
        <p>جارٍ تحميل السلة...</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="container">
      <h1>سلة التسوق ({items.length})</h1>

      {error && (
        <p role="alert" style={{ color: "var(--alis-danger)", fontWeight: 700 }}>
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <div className="state-message">
          <h2>سلة التسوق فارغة</h2>
          <p>لم تضيفي أي منتجات إلى السلة بعد.</p>
          <Link className="button" to="/products">
            تصفحي المنتجات
          </Link>
        </div>
      ) : (
        <div className="detail-grid" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
          {/* قائمة المنتجات في السلة */}
          <div style={{ display: "grid", gap: "12px" }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--alis-border)",
                  borderRadius: "16px",
                  padding: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div>
                  <strong>{item.productName || item.name}</strong>
                  <p style={{ margin: "4px 0", color: "var(--alis-muted)", fontSize: "0.9rem" }}>
                    {item.shade || item.sizeLabel || item.sku} — سعر الوحدة:{" "}
                    {formatJOD(item.priceFils)}
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className="button-outline"
                    style={{ minHeight: "36px", padding: "4px 12px" }}
                    onClick={() => updateQty(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                  >
                    -
                  </button>
                  <span style={{ fontWeight: 800, minWidth: "24px", textAlign: "center" }}>
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    className="button-outline"
                    style={{ minHeight: "36px", padding: "4px 12px" }}
                    onClick={() => updateQty(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--alis-danger)",
                      fontWeight: 700,
                      cursor: "pointer",
                      marginInlineStart: "8px",
                    }}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* ملخص التكلفة والكوبون ونموذج العنوان */}
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--alis-border)",
              borderRadius: "20px",
              padding: "22px",
              display: "grid",
              gap: "16px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1.25rem", color: "var(--alis-plum)" }}>
              ملخص الطلب
            </h2>

            {/* كود الخصم */}
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                aria-label="كود الخصم"
                placeholder="كود الخصم (اختياري)"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="button-outline"
                onClick={() => fetchQuote(couponCode)}
              >
                تطبيق
              </button>
            </div>
            {couponMsg && (
              <p style={{ margin: 0, color: "var(--alis-success)", fontSize: "0.9rem", fontWeight: 700 }}>
                {couponMsg}
              </p>
            )}
            {couponErr && (
              <p style={{ margin: 0, color: "var(--alis-danger)", fontSize: "0.9rem", fontWeight: 700 }}>
                {couponErr}
              </p>
            )}

            {quote && (
              <div style={{ display: "grid", gap: "8px", paddingBlock: "12px", borderBlock: "1px solid var(--alis-border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>المجموع الفرعي:</span>
                  <strong>{formatJOD(quote.subtotalFils)}</strong>
                </div>
                {quote.discountFils > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--alis-success)" }}>
                    <span>الخصم ({quote.couponCode}):</span>
                    <strong>- {formatJOD(quote.discountFils)}</strong>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>الشحن التجريبي:</span>
                  <strong>{quote.shippingFils === 0 ? "مجاني" : formatJOD(quote.shippingFils)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1.15rem", color: "var(--alis-plum)", marginTop: "6px" }}>
                  <span>الإجمالي النهائي:</span>
                  <strong>{formatJOD(quote.totalFils)}</strong>
                </div>
              </div>
            )}

            {/* نموذج عنوان التوصيل */}
            <form onSubmit={handleCheckout} style={{ display: "grid", gap: "10px" }}>
              <h3 style={{ margin: "4px 0", fontSize: "1.05rem" }}>عنوان التوصيل</h3>
              <input
                type="text"
                placeholder="اسم المستلم"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                required
              />
              <input
                type="tel"
                placeholder="رقم الهاتف (079...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="المدينة"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="اسم الشارع وتفاصيل العنوان"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                required
              />
              <button type="submit" className="button" disabled={submitting}>
                {submitting ? "جارٍ تأكيد الطلب..." : "تأكيد الطلب الآن"}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}