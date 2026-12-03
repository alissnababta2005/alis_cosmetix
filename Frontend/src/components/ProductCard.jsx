import { useState } from "react";
import { Link } from "react-router-dom";
import { formatJOD } from "../lib/api.js";

export function ProductCard({ product }) {
  const [brokenImage, setBrokenImage] = useState(false);
  const variants = product.variants ?? [];
  const available = variants.find((v) => v.stockQty > 0);
  const priceVariant = available ?? variants[0];
  const inStock = Boolean(available);

  return (
    <article className="product-card modern-card">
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
        <p className={`stock-label ${inStock ? "stock-in" : "stock-out"}`}>
          {inStock ? "متوفر في المخزون" : "نفد المخزون"}
        </p>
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