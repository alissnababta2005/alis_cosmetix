import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { ProductCard } from "../components/ProductCard.jsx";
import { ProductSkeleton } from "../components/ProductSkeleton.jsx";

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const brandId = searchParams.get("brandId") || "";
  const inStock = searchParams.get("inStock") === "true";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "newest";
  const page = Number(searchParams.get("page") || "1");

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [facets, setFacets] = useState({ categories: [], brands: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "false") {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams({});
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    const timer = setTimeout(() => {
      const qs = new URLSearchParams({
        search,
        category,
        brandId,
        inStock: String(inStock),
        minPrice,
        maxPrice,
        sort,
        page: String(page),
        pageSize: "8",
      });

      api(`/v2/products?${qs.toString()}`, { signal: controller.signal })
        .then((data) => {
          setItems(data.items || []);
          setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
          if (data.facets) setFacets(data.facets);
        })
        .catch((err) => {
          if (err.name !== "AbortError") setError(err.message);
        })
        .finally(() => setLoading(false));
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, brandId, inStock, minPrice, maxPrice, sort, page, retry]);

  const invalidPriceRange =
    minPrice !== "" && maxPrice !== "" && Number(minPrice) > Number(maxPrice);

  return (
    <main id="main-content" className="container">
      <div className="section-head">
        <h1>كتالوج ALIS COSMETIX</h1>
        <span style={{ color: "var(--alis-muted)", fontWeight: 600 }}>
          النتائج: {pagination.total} منتج
        </span>
      </div>

      {/* شريط البحث والفلاتر المتقدمة */}
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--alis-border)",
          borderRadius: "18px",
          padding: "18px",
          marginBottom: "24px",
          display: "grid",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
          }}
        >
          <div>
            <label htmlFor="f-search" style={{ display: "block", fontSize: "0.88rem", marginBottom: "4px" }}>
              بحث بالاسم
            </label>
            <input
              id="f-search"
              type="search"
              placeholder="اسم المنتج..."
              value={search}
              onChange={(e) => updateFilter("search", e.target.value)}
              style={{ width: "100%" }}
            />
          </div>

          <div>
            <label htmlFor="f-category" style={{ display: "block", fontSize: "0.88rem", marginBottom: "4px" }}>
              الفئة
            </label>
            <select
              id="f-category"
              value={category}
              onChange={(e) => updateFilter("category", e.target.value)}
              style={{ width: "100%" }}
            >
              <option value="">كل الفئات</option>
              {facets.categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-brand" style={{ display: "block", fontSize: "0.88rem", marginBottom: "4px" }}>
              العلامة التجارية
            </label>
            <select
              id="f-brand"
              value={brandId}
              onChange={(e) => updateFilter("brandId", e.target.value)}
              style={{ width: "100%" }}
            >
              <option value="">كل العلامات</option>
              {facets.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-sort" style={{ display: "block", fontSize: "0.88rem", marginBottom: "4px" }}>
              الترتيب حسب
            </label>
            <select
              id="f-sort"
              value={sort}
              onChange={(e) => updateFilter("sort", e.target.value)}
              style={{ width: "100%" }}
            >
              <option value="newest">الأحدث</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <input
              type="number"
              min="0"
              step="0.5"
              aria-label="أقل سعر بالدينار"
              placeholder="من سعر (JOD)"
              value={minPrice}
              onChange={(e) => updateFilter("minPrice", e.target.value)}
              style={{ width: "130px" }}
            />
            <input
              type="number"
              min="0"
              step="0.5"
              aria-label="أعلى سعر بالدينار"
              placeholder="إلى سعر (JOD)"
              value={maxPrice}
              onChange={(e) => updateFilter("maxPrice", e.target.value)}
              style={{ width: "130px" }}
            />
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => updateFilter("inStock", e.target.checked)}
                style={{ minHeight: "auto" }}
              />
              المتوفر فقط
            </label>
          </div>

          <button type="button" className="button-outline" onClick={resetFilters}>
            مسح الفلاتر
          </button>
        </div>

        {invalidPriceRange && (
          <p role="alert" style={{ color: "var(--alis-danger)", margin: 0, fontWeight: 700 }}>
            تنبيه: الحد الأدنى للسعر أعلى من الحد الأعلى.
          </p>
        )}
      </div>

      {/* عرض النتائج */}
      {loading ? (
        <section className="product-grid" aria-label="جار تحميل المنتجات">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductSkeleton key={i} />
          ))}
        </section>
      ) : error ? (
        <div className="state-message" role="alert">
          <h2>تعذر عرض المنتجات</h2>
          <p>{error}</p>
          <button type="button" className="button" onClick={() => setRetry((x) => x + 1)}>
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="state-message">
          <h2>لا توجد منتجات مطابقة</h2>
          <p>جربي تعديل الفلاتر أو مسح البحث لعرض جميع المنتجات.</p>
          <button type="button" className="button" onClick={resetFilters}>
            عرض كل المنتجات
          </button>
        </div>
      ) : (
        <>
          <section className="product-grid" aria-label="قائمة المنتجات">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </section>

          {/* شريط الترقيم Pagination */}
          {pagination.totalPages > 1 && (
            <nav
              aria-label="التنقل بين الصفحات"
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: "12px",
                marginTop: "32px",
              }}
            >
              <button
                type="button"
                className="button-outline"
                disabled={pagination.page <= 1}
                onClick={() => updateFilter("page", pagination.page - 1)}
              >
                السابق
              </button>
              <span style={{ fontWeight: 700 }}>
                صفحة {pagination.page} من {pagination.totalPages}
              </span>
              <button
                type="button"
                className="button-outline"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateFilter("page", pagination.page + 1)}
              >
                التالي
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}