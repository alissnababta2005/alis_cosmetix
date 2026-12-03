import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  products,
  productVariants,
  categories,
  brands,
  orders,
  users,
} from "../db/schema.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// حماية جميع مسارات الإدارة: يجب تسجيل الدخول وأن يكون الدور admin
router.use(requireAuth, requireAdmin);

// 1. جلب التصنيفات والعلامات التجارية لنموذج إضافة المنتج
router.get("/meta", async (_req, res) => {
  try {
    const allCategories = await db.select().from(categories);
    const allBrands = await db.select().from(brands);
    res.json({ categories: allCategories, brands: allBrands });
  } catch (err) {
    console.error("Admin meta error:", err);
    res.status(500).json({ error: "Failed to load metadata" });
  }
});

// 2. إضافة منتج جديد مع المتغير الأساسي له (Variant)
router.post("/products", async (req, res) => {
  try {
    const {
      name,
      description,
      imageUrl,
      categoryId,
      brandId,
      sku,
      shade,
      sizeLabel,
      priceJOD,
      stockQty,
    } = req.body;

    if (!name || !categoryId || !brandId || !sku || priceJOD == null) {
      return res.status(400).json({ error: "Missing required product fields" });
    }

    const slug =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-") +
      "-" +
      Date.now().toString().slice(-4);

    const priceFils = Math.round(Number(priceJOD) * 1000);

    const [newProduct] = await db
      .insert(products)
      .values({
        name: name.trim(),
        slug,
        description: description?.trim() || "",
        imageUrl: imageUrl?.trim() || null,
        categoryId: Number(categoryId),
        brandId: Number(brandId),
      })
      .returning();

    const [newVariant] = await db
      .insert(productVariants)
      .values({
        productId: newProduct.id,
        sku: sku.trim().toUpperCase(),
        shade: shade?.trim() || null,
        sizeLabel: sizeLabel?.trim() || null,
        priceFils,
        stockQty: Number(stockQty || 0),
      })
      .returning();

    res.status(201).json({ product: newProduct, variant: newVariant });
  } catch (err) {
    console.error("Create product error:", err);
    res.status(500).json({ error: "Failed to create product (check unique SKU)" });
  }
});

// 3. جلب جميع طلبات الزبائن في المتجر
router.get("/orders", async (_req, res) => {
  try {
    const allOrders = await db
      .select({
        id: orders.id,
        status: orders.status,
        totalFils: orders.totalFils,
        addressSnapshot: orders.addressSnapshot,
        createdAt: orders.createdAt,
        customerName: users.fullName,
        customerEmail: users.email,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.id));

    res.json(allOrders);
  } catch (err) {
    console.error("Admin orders error:", err);
    res.status(500).json({ error: "Failed to load orders" });
  }
});

// 4. تحديث حالة الطلب (pending -> shipped -> delivered / cancelled)
router.patch("/orders/:id/status", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ["pending", "shipped", "delivered", "cancelled"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid order status" });
    }

    const [updated] = await db
      .update(orders)
      .set({ status })
      .where(eq(orders.id, orderId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Order not found" });
    }

    res.json(updated);
  } catch (err) {
    console.error("Update order status error:", err);
    res.status(500).json({ error: "Failed to update order status" });
  }
});

export default router;