import { useState, useEffect } from "react";
import { api, formatJOD } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const ALLOWED_NEXT = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default function Admin() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [meta, setMeta] = useState({ categories: [], brands: [], products: [] });
  const [orders, setOrders] = useState([]);
  const [couponsList, setCouponsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // حقول إضافة منتج
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [sku, setSku] = useState("");
  const [shade, setShade] = useState("");
  const [sizeLabel, setSizeLabel] = useState("");
  const [priceJOD, setPriceJOD] = useState("");
  const [stockQty, setStockQty] = useState(10);

  // حقول إضافة كوبون (LAB 18)
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState("PERCENT");
  const [cValue, setCValue] = useState("");
  const [cMinJOD, setCMinJOD] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [metricsRes, metaRes, ordersRes, couponsRes] = await Promise.all([
        api("/admin/metrics"),
        api("/admin/meta"),
        api("/admin/orders"),
        api("/admin/coupons"),
      ]);
      setMetrics(metricsRes);
      setMeta(metaRes);
      setOrders(ordersRes);
      setCouponsList(couponsRes);
      if (metaRes.categories.length > 0 && !categoryId) setCategoryId(metaRes.categories[0].id);
      if (metaRes.brands.length > 0 && !brandId) setBrandId(metaRes.brands[0].id);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") loadData();
    else setLoading(false);
  }, [user]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await api("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          imageUrl,
          categoryId,
          brandId,
          sku,
          shade,
          sizeLabel,
          priceJOD,
          stockQty,
        }),
      });
      setSuccess("تمت إضافة المنتج بنجاح!");
      setName("");
      setDescription("");
      setImageUrl("");
      setSku("");
      setShade("");
      setSizeLabel("");
      setPriceJOD("");
      setStockQty(10);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await api("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: cCode,
          type: cType,
          value: cValue,
          minSubtotalJOD: cMinJOD,
        }),
      });
      setSuccess(`تم إنشاء الكوبون ${cCode.toUpperCase()} بنجاح!`);
      setCCode("");
      setCValue("");
      setCMinJOD("");
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleProduct = async (productId) => {
    setError("");
    try {
      await api(`/admin/products/${productId}/toggle`, { method: "PATCH" });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStatusChange = async (orderId, status) => {
    if (!status) return;
    setError("");
    try {
      await api(`/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <main id="main-content" className="container">
        <div className="state-message">
          <h2>صلاحية مرفوضة (403)</h2>
          <p>هذه الصفحة مخصصة لإدارة المتجر فقط.</p>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main id="main-content" className="container">
        <p>جارٍ تحميل لوحة الإدارة...</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="container" style={{ display: "grid", gap: "32px" }}>
      <h1>لوحة إدارة ALIS COSMETIX</h1>

      {error && <p role="alert" style={{ color: "var(--alis-danger)", fontWeight: 700 }}>{error}</p>}
      {success && <p role="status" style={{ color: "var(--alis-success)", fontWeight: 700 }}>{success}</p>}

      {/* 1. بطاقات المؤشرات الرئيسية KPIs */}
      {metrics && (
        <section aria-label="ملخص الأداء" className="trust-strip">
          <div className="trust-card">
            <h3>الإيرادات المؤكدة</h3>
            <p style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--alis-plum)" }}>
              {formatJOD(metrics.revenueFils)}
            </p>
          </div>
          <div className="trust-card">
            <h3>إجمالي الطلبات</h3>
            <p style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--alis-plum)" }}>
              {metrics.totalOrders} طلب ({metrics.activeOrdersCount} نشط)
            </p>
          </div>
          <div className="trust-card">
            <h3>بانتظار المعالجة</h3>
            <p style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--alis-gold)" }}>
              {metrics.statusCounts.pending} طلب
            </p>
          </div>
          <div className="trust-card">
            <h3>تنبيهات انخفاض المخزون</h3>
            <p style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--alis-danger)" }}>
              {metrics.lowStockVariants.length} أصناف
            </p>
          </div>
        </section>
      )}

      {/* 2. إضافة منتج + إنشاء كوبون خصم */}
      <div className="detail-grid">
        <div style={{ padding: "22px", border: "1px solid var(--alis-border)", borderRadius: "20px", background: "var(--surface)" }}>
          <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "var(--alis-plum)" }}>إضافة منتج جديد</h2>
          <form onSubmit={handleCreateProduct} style={{ display: "grid", gap: "10px" }}>
            <input type="text" placeholder="اسم المنتج" value={name} onChange={(e) => setName(e.target.value)} required />
            <textarea placeholder="الوصف" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} style={{ padding: "10px", borderRadius: "12px", border: "1px solid var(--alis-border)" }} />
            <input type="url" placeholder="رابط الصورة (اختياري)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {meta.categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
              <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                {meta.brands.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
              <input type="text" placeholder="SKU" value={sku} onChange={(e) => setSku(e.target.value)} required />
              <input type="text" placeholder="الدرجة" value={shade} onChange={(e) => setShade(e.target.value)} />
              <input type="text" placeholder="الحجم" value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <input type="number" step="0.01" placeholder="السعر (JOD)" value={priceJOD} onChange={(e) => setPriceJOD(e.target.value)} required />
              <input type="number" placeholder="الكمية" value={stockQty} onChange={(e) => setStockQty(e.target.value)} required />
            </div>
            <button type="submit" className="button">نشر المنتج</button>
          </form>
        </div>

        <div style={{ padding: "22px", border: "1px solid var(--alis-border)", borderRadius: "20px", background: "var(--surface)" }}>
          <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "var(--alis-plum)" }}>إنشاء كوبون خصم</h2>
          <form onSubmit={handleCreateCoupon} style={{ display: "grid", gap: "10px" }}>
            <input type="text" placeholder="كود الكوبون (مثلاً: ALIS15)" value={cCode} onChange={(e) => setCCode(e.target.value)} required />
            <select value={cType} onChange={(e) => setCType(e.target.value)}>
              <option value="PERCENT">نسبة مئوية (%)</option>
              <option value="FIXED">مبلغ ثابت بالدينار (JOD)</option>
            </select>
            <input type="number" step="0.1" placeholder={cType === "PERCENT" ? "النسبة (مثلاً 15)" : "المبلغ بالدينار (مثلاً 3)"} value={cValue} onChange={(e) => setCValue(e.target.value)} required />
            <input type="number" step="0.5" placeholder="الحد الأدنى للطلب بالدينار (اختياري)" value={cMinJOD} onChange={(e) => setCMinJOD(e.target.value)} />
            <button type="submit" className="button">حفظ الكوبون</button>
          </form>

          {couponsList.length > 0 && (
            <div style={{ marginTop: "16px" }}>
              <strong>الكوبونات النشطة ({couponsList.length}):</strong>
              <ul style={{ paddingInlineStart: "18px", margin: "8px 0 0" }}>
                {couponsList.map((cp) => (
                  <li key={cp.id}>
                    <strong>{cp.code}</strong> —{" "}
                    {cp.type === "PERCENT" ? `${cp.value}%` : formatJOD(cp.value)} (استُخدم: {cp.usedCount})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* 3. إدارة ظهور المنتجات */}
      <div>
        <h2>إدارة المنتجات ({meta.products.length})</h2>
        <div style={{ display: "grid", gap: "8px" }}>
          {meta.products.map((p) => (
            <div key={p.id} style={{ padding: "12px 16px", background: "var(--surface)", border: "1px solid var(--alis-border)", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>
                <strong>{p.name}</strong> —{" "}
                <span style={{ color: p.isActive ? "var(--alis-success)" : "var(--alis-danger)", fontWeight: 700 }}>
                  {p.isActive ? "ظاهر في المتجر" : "مخفي"}
                </span>
              </span>
              <button type="button" className="button-outline" onClick={() => handleToggleProduct(p.id)}>
                {p.isActive ? "إخفاء" : "تفعيل"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. إدارة الطلبات */}
      <div>
        <h2>طلبات العملاء ({orders.length})</h2>
        <div style={{ display: "grid", gap: "12px" }}>
          {orders.map((o) => {
            const nextOptions = ALLOWED_NEXT[o.status] || [];
            return (
              <div key={o.id} style={{ padding: "16px", background: "var(--surface)", border: "1px solid var(--alis-border)", borderRadius: "14px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <strong>طلب #{o.id}</strong> — {o.customerName} ({o.customerEmail})
                  <p style={{ margin: "4px 0", fontSize: "0.9rem", color: "var(--alis-muted)" }}>{o.addressSnapshot}</p>
                  <strong style={{ color: "var(--alis-plum)" }}>{formatJOD(o.totalFils)}</strong>
                </div>
                <div>
                  <span style={{ marginInlineEnd: "10px", fontWeight: 700 }}>{o.status}</span>
                  {nextOptions.length > 0 && (
                    <select defaultValue="" onChange={(e) => handleStatusChange(o.id, e.target.value)}>
                      <option value="" disabled>نقل الحالة إلى...</option>
                      {nextOptions.map((st) => (<option key={st} value={st}>{st}</option>))}
                    </select>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}