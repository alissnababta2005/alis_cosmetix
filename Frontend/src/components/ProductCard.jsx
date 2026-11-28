import { Link } from "react-router-dom";
import { formatJOD } from "../lib/api";

export default function ProductCard({ product }) {
  const minPriceFils =
    product.variants && product.variants.length > 0
      ? Math.min(...product.variants.map((v) => v.priceFils))
      : 0;

  return (
    <article className="product-card">
      <img
        src={product.imageUrl || "https://placehold.co/300x220/4b2639/fdfaf9?text=ALIS"}
        alt={product.name}
        style={{ width: "100%", height: "200px", objectFit: "cover", borderRadius: "8px" }}
      />
      <h3>{product.name}</h3>
      <p style={{ color: "#4b2639", fontWeight: "bold" }}>{formatJOD(minPriceFils)}</p>
      <Link to={`/products/${product.id}`} className="btn-primary">
        View Details
      </Link>
    </article>
  );
}