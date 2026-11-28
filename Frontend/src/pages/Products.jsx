import { useState, useEffect } from "react";
import { api } from "../lib/api";
import ProductCard from "../components/ProductCard";

export default function Products() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/categories")
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");

    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (selectedCategory) params.set("category", selectedCategory);

    const queryString = params.toString() ? `?${params.toString()}` : "";

    api(`/products${queryString}`)
      .then(setItems)
      .catch((err) => setError(err.message || "Failed to load products"))
      .finally(() => setLoading(false));
  }, [search, selectedCategory]);

  return (
    <section>
      <h2>Our Collection</h2>

      <div style={{ display: "flex", gap: "12px", marginBottom: "24px", flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="Search products (e.g. Lipstick)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc", minWidth: "240px" }}
        />

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          style={{ padding: "10px", borderRadius: "6px", border: "1px solid #ccc" }}
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {loading && <p>Loading products...</p>}

      {!loading && error && (
        <p style={{ color: "crimson", fontWeight: "bold" }}>Error: {error}</p>
      )}

      {!loading && !error && items.length === 0 && (
        <p>No products found matching your criteria.</p>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}