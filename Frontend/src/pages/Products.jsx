import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { ProductCard } from "../components/ProductCard.jsx";
import { ProductSkeleton } from "../components/ProductSkeleton.jsx";

export default function Products() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const timer = setTimeout(() => {
      api(`/products?search=${encodeURIComponent(query)}`)
        .then((data) => {
          if (active) setItems(data);
        })
        .catch((e) => {
          if (active) setError(e.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, retry]);

  return (
    <main id="main-content" className="container">
      <h1>تسوقي منتجات ALIS COSMETIX</h1>

      <div className="search-bar">
        <label htmlFor="product-search">ابحثي عن منتج</label>
        <input
          id="product-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="اسم المنتج"
        />
      </div>

      {loading ? (
        <section className="product-grid" aria-label="جار تحميل المنتجات">
          {Array.from({ length: 6 }, (_, i) => (
            <ProductSkeleton key={i} />
          ))}
        </section>
      ) : error ? (
        <div className="state-message" role="alert">
          <h2>تعذر عرض المنتجات</h2>
          <p>{error}</p>
          <button
            type="button"
            className="button"
            onClick={() => setRetry((x) => x + 1)}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="state-message">
          <h2>لا توجد نتائج</h2>
          <p>جربي كلمة بحث أخرى.</p>
        </div>
      ) : (
        <section className="product-grid" aria-label="قائمة المنتجات">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </section>
      )}
    </main>
  );
}