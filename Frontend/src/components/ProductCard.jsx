import { useState } from "react";
import { Link } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";

export function ProductCard({ product }) {
  const [brokenImage, setBrokenImage] = useState(false);
  const [saved, setSaved] = useState(false);
  const [wishMsg, setWishMsg] = useState("");

  const variants = product.variants ?? [];
  const available = variants.find((v) => v.stockQty > 0);
  const priceVariant = available ?? variants[0];
  const inStock = Boolean(available);

  const toggleWishlist = async () => {
    try {
      const res = await api("/wishlist/items", {
        method: "POST",
        body: JSON.stringify({ productId: product.id }),
      });
      setSaved(res.saved);
      setWishMsg(res.saved ? "حُفظ في المفضلة" : "أُزيل من المفضلة");
      setTimeout(() => setWishMsg(""), 2000);
    } catch {
      setWishMsg("سجّلي الدخول للحفظ");
      setTimeout(() => setWishMsg(""), 2500);
    }
  };

  return (
    <article className="product-card modern-card" style={{ position: "relative" }}>
      <button
        type="button"
        onClick={toggleWishlist}
        aria-label={saved ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          zIndex: 10,
          width: "38px",
          height: "38px",
          borderRadius: "50%",
          border: "1px solid var(--alis-border)",
          background: "var(--surface)",
          color: saved ? "var(--alis-danger)" : "var(--alis-plum)",
          fontSize: "1.2rem",
          cursor: "pointer",
          display: "grid",
          placeItems: "center",
        }}
      >
        {saved ? "♥" : "♡"}
      </button>

      <Link
        to={`/products/${product.id}`}
        className="card-media"
        aria-label={`عرض تفاصيل ${product.name}`}
      >
        {product.imageUrl && !brokenImage ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            onError={() => setBrokenImage(true)}
          />
        ) : (
          <span className="image-placeholder" aria-hidden="true">
            ALIS
          </span>
        )}
      </Link>

      <div className="card-content">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <p className={`stock-label ${inStock ? "stock-in" : "stock-out"}`}>
            {inStock ? "متوفر في المخزون" : "نفد المخزون"}
          </p>
          {wishMsg && (
            <span style={{ fontSize: "0.78rem", color: "var(--alis-plum)", fontWeight: 700 }}>
              {wishMsg}
            </span>
          )}
        </div>

        <h3>
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="card-price">
          {priceVariant ? formatJOD(priceVariant.priceFils) : "غير متوفر"}
        </p>
        <Link className="button card-action" to={`/products/${product.id}`}>
          اختيار الدرجة والتفاصيل
        </Link>
      </div>
    </article>
  );
}