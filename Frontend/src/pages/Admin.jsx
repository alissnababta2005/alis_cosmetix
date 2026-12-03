import { useState, useEffect } from "react";
import { api, formatJOD } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const ALLOWED_NEXT = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default function Admin() {
  const { user } = useAuth();
  const [meta, setMeta] = useState({ categories: [], brands: [], products: [] });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

  const loadData = async () => {
    setLoading(true);
    try {
      const [metaRes, ordersRes] = await Promise.all([
        api("/admin/meta"),
        api("/admin/orders"),
      ]);
      setMeta(metaRes);
      setOrders(ordersRes);
      if (metaRes.categories.length > 0 && !categoryId) {
        setCategoryId(metaRes.categories[0].id);
      }
      if (metaRes.brands.length > 0 && !brandId) {
        setBrandId(metaRes.brands[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      loadData();
    } else {
      setLoading(false);
    }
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
      setSuccess("Product added successfully!");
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
      <section>
        <h2>Access Denied (403)</h2>
        <p>You need an Administrator account to view this dashboard.</p>
      </section>
    );
  }

  if (loading) return <p>Loading Admin Dashboard...</p>;

  return (
    <section style={{ display: "grid", gap: "32px" }}>
      <h2>ALIS COSMETIX — Admin Dashboard</h2>

      {error && <p style={{ color: "crimson", fontWeight: "bold" }}>{error}</p>}
      {success && <p style={{ color: "green", fontWeight: "bold" }}>{success}</p>}

      {/* 1. إضافة منتج جديد */}
      <div style={{ padding: "20px", border: "1px solid #ddd", borderRadius: "10px", background: "#fdfaf9" }}>
        <h3 style={{ marginTop: 0 }}>Add New Product</h3>
        <form onSubmit={handleCreateProduct} style={{ display: "grid", gap: "12px", maxWidth: "550px" }}>
          <input type="text" placeholder="Product Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
          <textarea placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
          <input type="url" placeholder="Image URL (optional)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}>
              {meta.categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
            <select value={brandId} onChange={(e) => setBrandId(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}>
              {meta.brands.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
            <input type="text" placeholder="SKU (e.g. ALIS-009)" value={sku} onChange={(e) => setSku(e.target.value)} required style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
            <input type="text" placeholder="Shade (optional)" value={shade} onChange={(e) => setShade(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
            <input type="text" placeholder="Size (e.g. 50ml)" value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <input type="number" step="0.01" placeholder="Price in JOD (e.g. 14.50)" value={priceJOD} onChange={(e) => setPriceJOD(e.target.value)} required style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
            <input type="number" placeholder="Stock Qty" value={stockQty} onChange={(e) => setStockQty(e.target.value)} required style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }} />
          </div>
          <button type="submit" className="btn-primary">Publish Product</button>
        </form>
      </div>

      {/* 2. إدارة ظهور المنتجات (Soft Disable / isActive) */}
      <div>
        <h3>Manage Products Visibility ({meta.products.length})</h3>
        <div style={{ display: "grid", gap: "8px" }}>
          {meta.products.map((p) => (
            <div key={p.id} style={{ padding: "10px 14px", border: "1px solid #ddd", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>
                <strong>{p.name}</strong> —{" "}
                <span style={{ color: p.isActive ? "green" : "crimson" }}>
                  {p.isActive ? "Active (Visible)" : "Hidden (Inactive)"}
                </span>
              </span>
              <button onClick={() => handleToggleProduct(p.id)} style={{ padding: "6px 12px", borderRadius: "6px", cursor: "pointer" }}>
                {p.isActive ? "Hide Product" : "Activate Product"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. إدارة طلبات الزبائن */}
      <div>
        <h3>Customer Orders ({orders.length})</h3>
        {orders.length === 0 ? (
          <p>No orders placed yet.</p>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {orders.map((o) => {
              const nextOptions = ALLOWED_NEXT[o.status] || [];
              return (
                <div key={o.id} style={{ padding: "14px", border: "1px solid #ddd", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <strong>Order #{o.id}</strong> — {o.customerName} ({o.customerEmail})
                    <p style={{ margin: "4px 0", fontSize: "0.9rem", color: "#555" }}>{o.addressSnapshot}</p>
                    <span style={{ fontWeight: "bold", color: "#4b2639" }}>Total: {formatJOD(o.totalFils)}</span>
                  </div>

                  <div>
                    <span style={{ marginRight: "10px", fontWeight: "bold", textTransform: "uppercase" }}>
                      Current: {o.status}
                    </span>
                    {nextOptions.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => handleStatusChange(o.id, e.target.value)}
                        style={{ padding: "8px", borderRadius: "6px", border: "1px solid #4b2639" }}
                      >
                        <option value="" disabled>Move to...</option>
                        {nextOptions.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}