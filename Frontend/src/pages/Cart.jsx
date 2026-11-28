import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api, formatJOD } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export default function Cart() {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], totalFils: 0 });
  const [loading, setLoading] = useState(true);
  const [shippingAddress, setShippingAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [error, setError] = useState("");

  const loadCart = () => {
    setLoading(true);
    api("/cart")
      .then(setCart)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) {
      loadCart();
    } else {
      setLoading(false);
    }
  }, [user]);

  const handleRemove = async (id) => {
    try {
      await api(`/cart/items/${id}`, { method: "DELETE" });
      loadCart();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const data = await api("/checkout", {
        method: "POST",
        body: JSON.stringify({ shippingAddress, phone }),
      });
      setOrderSuccess(data.order);
      setCart({ items: [], totalFils: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <section>
        <h2>Your Shopping Cart</h2>
        <p>Please <Link to="/login">login</Link> to view your cart and place orders.</p>
      </section>
    );
  }

  if (loading) return <p>Loading cart...</p>;

  return (
    <section style={{ maxWidth: "750px", margin: "0 auto" }}>
      <h2>Your Shopping Cart</h2>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {orderSuccess && (
        <div style={{ padding: "16px", background: "#e8f5e9", borderRadius: "8px", marginBottom: "20px" }}>
          <h3 style={{ color: "green", margin: 0 }}>Order Confirmed! (#{orderSuccess.id})</h3>
          <p>Total Paid (Cash on Delivery): <strong>{formatJOD(orderSuccess.totalFils)}</strong></p>
          <Link to="/products">Continue Shopping →</Link>
        </div>
      )}

      {cart.items.length === 0 ? (
        <p>Your cart is empty. <Link to="/products">Browse products</Link></p>
      ) : (
        <>
          <div style={{ display: "grid", gap: "12px", marginBottom: "24px" }}>
            {cart.items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                }}
              >
                <div>
                  <strong>{item.productName}</strong>
                  <p style={{ margin: "4px 0", fontSize: "0.9rem", color: "#555" }}>
                    {item.shade || "Standard"} {item.sizeLabel ? `(${item.sizeLabel})` : ""} × {item.quantity}
                  </p>
                  <span style={{ fontWeight: "bold", color: "#4b2639" }}>
                    {formatJOD(item.priceFils * item.quantity)}
                  </span>
                </div>
                <button
                  onClick={() => handleRemove(item.id)}
                  style={{ background: "crimson", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer" }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <h3>Total: {formatJOD(cart.totalFils)}</h3>

          <form onSubmit={handleCheckout} style={{ display: "grid", gap: "12px", marginTop: "20px", padding: "16px", background: "#f9f4f6", borderRadius: "8px" }}>
            <h4 style={{ margin: 0 }}>Delivery Details (Jordan)</h4>
            <input
              type="text"
              placeholder="City & Full Address (e.g. Amman, Khalda...)"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              required
              style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}
            />
            <input
              type="tel"
              placeholder="Phone Number (e.g. 079XXXXXXX)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}
            />
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? "Placing Order..." : `Confirm Order (${formatJOD(cart.totalFils)})`}
            </button>
          </form>
        </>
      )}
    </section>
  );
}