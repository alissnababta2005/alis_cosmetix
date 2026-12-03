import { Router } from "express";
import { eq, asc, desc } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  products,
  productVariants,
  categories,
  brands,
  productImages,
} from "../db/schema.js";

const router = Router();

// جلب التصنيفات
router.get("/categories", async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(asc(categories.name));
    res.json(rows);
  } catch (err) {
    console.error("Categories error:", err);
    res.status(500).json({ error: "Failed to load categories" });
  }
});

// جلب العلامات التجارية
router.get("/brands", async (_req, res) => {
  try {
    const rows = await db.select().from(brands).orderBy(asc(brands.name));
    res.json(rows);
  } catch (err) {
    console.error("Brands error:", err);
    res.status(500).json({ error: "Failed to load brands" });
  }
});

// دالة مساعدة لربط المنتجات بمتغيراتها وصورها
async function getEnrichedActiveProducts() {
  const allProducts = await db
    .select()
    .from(products)
    .where(eq(products.isActive, true))
    .orderBy(desc(products.id));

  const allVariants = await db.select().from(productVariants);
  const allCategories = await db.select().from(categories);
  const allBrands = await db.select().from(brands);

  const catMap = Object.fromEntries(allCategories.map((c) => [c.id, c]));
  const brandMap = Object.fromEntries(allBrands.map((b) => [b.id, b]));

  return allProducts.map((p) => ({
    ...p,
    category: catMap[p.categoryId] || null,
    brand: brandMap[p.brandId] || null,
    variants: allVariants.filter((v) => v.productId === p.id),
  }));
}

// 1. المسار الأصلي (للتوافق الكامل مع الإصدارات السابقة)
router.get("/products", async (req, res) => {
  try {
    const search = (req.query.search || "").trim().toLowerCase();
    let enriched = await getEnrichedActiveProducts();

    if (search) {
      enriched = enriched.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.description && p.description.toLowerCase().includes(search))
      );
    }

    res.json(enriched);
  } catch (err) {
    console.error("Products error:", err);
    res.status(500).json({ error: "Failed to load products" });
  }
});

// 2. مسار LAB 14 & 15 المحسّن: فلاتر متعددة + فرز + ترقيم صفحات (Pagination)
router.get("/v2/products", async (req, res) => {
  try {
    const search = (req.query.search || "").trim().toLowerCase();
    const categorySlug = (req.query.category || "").trim().toLowerCase();
    const brandId = req.query.brandId ? Number(req.query.brandId) : null;
    const inStockOnly = req.query.inStock === "true";
    const minPriceFils = req.query.minPrice ? Math.round(Number(req.query.minPrice) * 1000) : null;
    const maxPriceFils = req.query.maxPrice ? Math.round(Number(req.query.maxPrice) * 1000) : null;
    const sort = req.query.sort || "newest";
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(24, Math.max(1, Number(req.query.pageSize) || 8));

    let items = await getEnrichedActiveProducts();

    // تصفية البحث
    if (search) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.description && p.description.toLowerCase().includes(search))
      );
    }

    // تصفية الفئة
    if (categorySlug) {
      items = items.filter((p) => p.category?.slug === categorySlug);
    }

    // تصفية العلامة التجارية
    if (brandId) {
      items = items.filter((p) => p.brandId === brandId);
    }

    // تصفية التوفر في المخزون
    if (inStockOnly) {
      items = items.filter((p) => p.variants.some((v) => v.stockQty > 0));
    }

    // تصفية السعر (بالفلس)
    if (minPriceFils != null && !Number.isNaN(minPriceFils)) {
      items = items.filter((p) =>
        p.variants.some((v) => v.priceFils >= minPriceFils)
      );
    }
    if (maxPriceFils != null && !Number.isNaN(maxPriceFils)) {
      items = items.filter((p) =>
        p.variants.some((v) => v.priceFils <= maxPriceFils)
      );
    }

    // الترتيب (Sort)
    const getMinPrice = (p) =>
      p.variants.length ? Math.min(...p.variants.map((v) => v.priceFils)) : 0;

    if (sort === "price_asc") {
      items.sort((a, b) => getMinPrice(a) - getMinPrice(b) || b.id - a.id);
    } else if (sort === "price_desc") {
      items.sort((a, b) => getMinPrice(b) - getMinPrice(a) || b.id - a.id);
    } else {
      items.sort((a, b) => b.id - a.id);
    }

    // حساب الترقيم (Pagination)
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paginatedItems = items.slice(start, start + pageSize);

    const allCategories = await db.select().from(categories);
    const allBrands = await db.select().from(brands);

    res.json({
      items: paginatedItems,
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
      facets: {
        categories: allCategories,
        brands: allBrands,
      },
    });
  } catch (err) {
    console.error("V2 Products error:", err);
    res.status(500).json({ error: "Failed to load catalog" });
  }
});

// 3. تفاصيل منتج واحد (مع صوره الإضافية ومتغيراته)
router.get("/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid product ID" });
    }

    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product || !product.isActive) {
      return res.status(404).json({ error: "Product not found" });
    }

    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, id));

    const images = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, id))
      .orderBy(asc(productImages.sortOrder));

    res.json({ ...product, variants, images });
  } catch (err) {
    console.error("Product detail error:", err);
    res.status(500).json({ error: "Failed to load product details" });
  }
});

export default router;