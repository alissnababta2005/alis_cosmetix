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
router.use(requireAuth, requireAdmin);

// مسارات انتقال الحالة المسموحة حسب الدليل (LAB 11)
const VALID_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

// 1. جلب التصنيفات والعلامات التجارية والمنتجات للإدارة
router.get("/meta", async (_req, res) => {
  try {
    const allCategories = await db.select().from(categories);
    const allBrands = await db.select().from(brands);
    const allProducts = await db.select().from(products).orderBy(desc(products.id));
    res.json({ categories: allCategories, brands: allBrands, products: allProducts });
  } catch (err) {
    console.error("Admin meta error:", err);
    res.status(500).json({ error: "Failed to load metadata" });
  }
});

// 2. إضافة منتج جديد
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
      name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") +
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
        isActive: true,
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
    res.status(409).json({ error: "Failed to create product (SKU may already exist)" });
  }
});

// 3. تفعيل أو إخفاء منتج (Soft Disable عبر isActive بدل الحذف)
router.patch("/products/:id/toggle", async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const [existing] = await db.select().from(products).where(eq(products.id, productId));
    if (!existing) {
      return res.status(404).json({ error: "Product not found" });
    }

    const [updated] = await db
      .update(products)
      .set({ isActive: !existing.isActive })
      .where(eq(products.id, productId))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Toggle product error:", err);
    res.status(500).json({ error: "Failed to toggle product status" });
  }
});

// 4. جلب جميع الطلبات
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

// 5. تحديث حالة الطلب وفق مسار الانتقال المسموح فقط
router.patch("/orders/:id/status", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status: nextStatus } = req.body;

    const [currentOrder] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!currentOrder) {
      return res.status(404).json({ error: "Order not found" });
    }

    const allowedNext = VALID_TRANSITIONS[currentOrder.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return res.status(400).json({
        error: `Cannot change order status from '${currentOrder.status}' to '${nextStatus}'`,
      });
    }

    const [updated] = await db
      .update(orders)
      .set({ status: nextStatus })
      .where(eq(orders.id, orderId))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Update order status error:", err);
    res.status(500).json({ error: "Failed to update order status" });
  }
});

export default router;