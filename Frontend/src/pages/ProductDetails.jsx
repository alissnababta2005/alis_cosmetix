import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, formatJOD } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export default function ProductDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    api(`/products/${id}`)
      .then((data) => {
        setProduct(data);
        if (data.variants && data.variants.length > 0) {
          setSelectedVariantId(data.variants[0].id);
        }
      })
      .catch((err) => setError(err.message || "Product not found"))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAddToCart = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setAdding(true);
    setMessage("");
    setError("");
    try {
      await api("/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId: selectedVariantId, quantity }),
      });
      setMessage("Added to your cart!");
    } catch (err) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <p>Loading product details...</p>;
  if (error && !product) return <p style={{ color: "crimson" }}>{error}</p>;
  if (!product) return <p>Product not found.</p>;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];

  return (
    <section style={{ maxWidth: "700px", margin: "0 auto" }}>
      <Link to="/products">← Back to Products</Link>

      <div style={{ marginTop: "20px", display: "grid", gap: "20px" }}>
        <img
          src={product.imageUrl || "https://placehold.co/400x300/4b2639/fdfaf9?text=ALIS"}
          alt={product.name}
          style={{ width: "100%", maxHeight: "350px", objectFit: "cover", borderRadius: "10px" }}
        />

        <div>
          <h1>{product.name}</h1>
          <p>{product.description}</p>

          {product.variants.length > 0 && (
            <div style={{ margin: "16px 0" }}>
              <label htmlFor="variant-select" style={{ display: "block", marginBottom: "8px", fontWeight: "bold" }}>
                Select Shade / Size:
              </label>
              <select
                id="variant-select"
                value={selectedVariantId || ""}
                onChange={(e) => setSelectedVariantId(Number(e.target.value))}
                style={{ padding: "10px", borderRadius: "6px", border: "1px solid #4b2639", minWidth: "220px" }}
              >
                {product.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shade || "Standard"} {v.sizeLabel ? `(${v.sizeLabel})` : ""} - {formatJOD(v.priceFils)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeVariant && (
            <div style={{ marginTop: "12px" }}>
              <p style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#4b2639" }}>
                Price: {formatJOD(activeVariant.priceFils)}
              </p>
              <p style={{ color: activeVariant.stockQty > 0 ? "green" : "crimson" }}>
                {activeVariant.stockQty > 0
                  ? `In Stock (${activeVariant.stockQty} available)`
                  : "Out of Stock"}
              </p>

              {activeVariant.stockQty > 0 && (
                <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "16px" }}>
                  <input
                    type="number"
                    min={1}
                    max={activeVariant.stockQty}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    style={{ width: "70px", padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}
                  />
                  <button
                    onClick={handleAddToCart}
                    disabled={adding}
                    className="btn-primary"
                  >
                    {adding ? "Adding..." : "Add to Cart"}
                  </button>
                </div>
              )}

              {message && (
                <p style={{ color: "green", fontWeight: "bold", marginTop: "12px" }}>
                  {message} <Link to="/cart">View Cart →</Link>
                </p>
              )}
              {error && <p style={{ color: "crimson", marginTop: "12px" }}>{error}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}