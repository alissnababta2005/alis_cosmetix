import { Router } from "express";
import { eq, ilike, and, inArray } from "drizzle-orm";
import { db } from "../db/client.js";
import { categories, products, productVariants } from "../db/schema.js";

const router = Router();

// 1. جلب جميع التصنيفات
router.get("/categories", async (_req, res) => {
  try {
    const allCategories = await db.select().from(categories);
    res.json(allCategories);
  } catch (err) {
    console.error("Error fetching categories:", err);
    res.status(500).json({ error: "Failed to load categories" });
  }
});

// 2. جلب جميع المنتجات النشطة مع متغيراتها (الألوان/الأحجام) + دعم البحث والتصفية
router.get("/products", async (req, res) => {
  try {
    const { search, category } = req.query;

    const conditions = [eq(products.isActive, true)];

    if (search && typeof search === "string" && search.trim() !== "") {
      conditions.push(ilike(products.name, `%${search.trim()}%`));
    }

    if (category && typeof category === "string" && category.trim() !== "") {
      const [foundCat] = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, category.trim()));

      if (!foundCat) {
        return res.json([]);
      }
      conditions.push(eq(products.categoryId, foundCat.id));
    }

    const productRows = await db
      .select()
      .from(products)
      .where(and(...conditions));

    if (productRows.length === 0) {
      return res.json([]);
    }

    const productIds = productRows.map((p) => p.id);
    const allVariants = await db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds));

    const result = productRows.map((product) => ({
      ...product,
      variants: allVariants.filter((v) => v.productId === product.id),
    }));

    res.json(result);
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ error: "Failed to load products" });
  }
});

// 3. جلب تفاصيل منتج واحد عبر ID مع التحقق من صحة الرقم
router.get("/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid product ID" });
    }

    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.isActive, true)));

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, product.id));

    res.json({ ...product, variants });
  } catch (err) {
    console.error("Error fetching product details:", err);
    res.status(500).json({ error: "Failed to load product details" });
  }
});

export default router;