export default function Orders() {
  return (
    <div>
      <h2 className="page-title">My Orders</h2>
      <p>Your order history and tracking status will appear here.</p>
    </div>
  );
}
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const loadOrders = () => {
    setLoading(true);
    api("/orders/me")
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) loadOrders();
    else setLoading(false);
  }, [user]);

  const viewOrderTimeline = async (orderId) => {
    try {
      const data = await api(`/orders/${orderId}`);
      setSelectedDetails(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm("هل أنتِ متأكدة من إلغاء هذا الطلب؟")) return;
    setMsg("");
    setError("");
    try {
      await api(`/orders/${orderId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "إلغاء من صفحة طلباتي" }),
      });
      setMsg(`تم إلغاء الطلب #${orderId} وإعادة الكميات للمخزون بنجاح.`);
      setSelectedDetails(null);
      loadOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!user) {
    return (
      <main id="main-content" className="container">
        <div className="state-message">
          <h2>طلباتي</h2>
          <p>يرجى تسجيل الدخول لمتابعة طلباتك.</p>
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
        <p>جارٍ تحميل طلباتك...</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="container">
      <h1>طلباتي ({orders.length})</h1>

      {msg && (
        <p role="status" style={{ color: "var(--alis-success)", fontWeight: 700 }}>
          {msg}
        </p>
      )}
      {error && (
        <p role="alert" style={{ color: "var(--alis-danger)", fontWeight: 700 }}>
          {error}
        </p>
      )}

      {orders.length === 0 ? (
        <div className="state-message">
          <h2>لا توجد طلبات سابقة</h2>
          <p>ابدئي رحلة التسوق الآن وسيظهر سجل طلباتك هنا.</p>
          <Link className="button" to="/products">
            تصفحي المتجر
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {orders.map((o) => (
            <div
              key={o.id}
              style={{
                background: "var(--surface)",
                border: "1px solid var(--alis-border)",
                borderRadius: "18px",
                padding: "18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <strong>طلب #{o.id}</strong> —{" "}
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: "99px",
                    background: "var(--alis-blush)",
                    color: "var(--alis-plum)",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                  }}
                >
                  {o.status}
                </span>
                <p style={{ margin: "6px 0 4px", color: "var(--alis-muted)", fontSize: "0.92rem" }}>
                  {o.addressSnapshot}
                </p>
                <strong style={{ color: "var(--alis-plum)" }}>
                  الإجمالي: {formatJOD(o.totalFils)}
                </strong>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="button-outline"
                  onClick={() => viewOrderTimeline(o.id)}
                >
                  التفاصيل والتتبع
                </button>
                {["pending", "processing"].includes(o.status) && (
                  <button
                    type="button"
                    onClick={() => handleCancelOrder(o.id)}
                    style={{
                      minHeight: "44px",
                      padding: "8px 16px",
                      borderRadius: "12px",
                      border: "1px solid var(--alis-danger)",
                      background: "transparent",
                      color: "var(--alis-danger)",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    إلغاء الطلب
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* عرض تفاصيل الطلب والخط الزمني */}
      {selectedDetails && (
        <section
          style={{
            marginTop: "28px",
            background: "var(--alis-blush)",
            border: "1px solid var(--alis-border)",
            borderRadius: "20px",
            padding: "22px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, color: "var(--alis-plum)" }}>
              تفاصيل الطلب #{selectedDetails.order.id}
            </h2>
            <button type="button" className="button-outline" onClick={() => setSelectedDetails(null)}>
              إغلاق
            </button>
          </div>

          <h3>العناصر المشتراة:</h3>
          <ul>
            {selectedDetails.items.map((it) => (
              <li key={it.id}>
                SKU: <strong>{it.sku}</strong> — الكمية: {it.quantity} — السعر:{" "}
                {formatJOD(it.lineTotalFils)}
              </li>
            ))}
          </ul>

          <h3>سجل تتبع الحالة (Timeline):</h3>
          {selectedDetails.timeline.length === 0 ? (
            <p>تم إنشاء الطلب بالحالة المبدئية: {selectedDetails.order.status}</p>
          ) : (
            <ul>
              {selectedDetails.timeline.map((ev) => (
                <li key={ev.id}>
                  <strong>{ev.toStatus}</strong> {ev.note ? `— ${ev.note}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}