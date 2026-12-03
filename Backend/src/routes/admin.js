import { Router } from "express";
import { eq, desc, lte, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  products,
  productVariants,
  categories,
  brands,
  orders,
  orderItems,
  orderStatusEvents,
  adminAuditLogs,
  users,
} from "../db/schema.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireAdmin);

const VALID_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

// 1. لوحة الإحصائيات والتقارير (GET /api/admin/metrics)
router.get("/metrics", async (_req, res) => {
  try {
    const allOrders = await db.select().from(orders);
    const validOrders = allOrders.filter((o) => o.status !== "cancelled");
    const revenueFils = validOrders.reduce((sum, o) => sum + o.totalFils, 0);

    const statusCounts = {
      pending: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of allOrders) {
      if (statusCounts[o.status] !== undefined) statusCounts[o.status]++;
    }

    const lowStockVariants = await db
      .select({
        id: productVariants.id,
        sku: productVariants.sku,
        shade: productVariants.shade,
        stockQty: productVariants.stockQty,
        productName: products.name,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(lte(productVariants.stockQty, 5));

    const recentLogs = await db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.id))
      .limit(10);

    res.json({
      revenueFils,
      totalOrders: allOrders.length,
      activeOrdersCount: validOrders.length,
      statusCounts,
      lowStockVariants,
      recentLogs,
    });
  } catch (err) {
    console.error("Admin metrics error:", err);
    res.status(500).json({ error: "Failed to load metrics" });
  }
});

// 2. جلب التصنيفات والعلامات التجارية والمنتجات
router.get("/meta", async (_req, res) => {
  try {
    const allCategories = await db.select().from(categories);
    const allBrands = await db.select().from(brands);
    const allProducts = await db.select().from(products).orderBy(desc(products.id));
    res.json({ categories: allCategories, brands: allBrands, products: allProducts });
  } catch (err) {
    res.status(500).json({ error: "Failed to load metadata" });
  }
});

// 3. إضافة منتج جديد مع تسجيل Audit Log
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

    await db.insert(adminAuditLogs).values({
      actorId: req.user.id,
      action: "CREATE_PRODUCT",
      entity: "products",
      entityId: newProduct.id,
      metadata: `Added ${newProduct.name} (${newVariant.sku})`,
    });

    res.status(201).json({ product: newProduct, variant: newVariant });
  } catch (err) {
    res.status(409).json({ error: "Failed to create product (SKU may already exist)" });
  }
});

// 4. تفعيل أو إخفاء منتج (Soft Disable)
router.patch("/products/:id/toggle", async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const [existing] = await db.select().from(products).where(eq(products.id, productId));
    if (!existing) return res.status(404).json({ error: "Product not found" });

    const [updated] = await db
      .update(products)
      .set({ isActive: !existing.isActive })
      .where(eq(products.id, productId))
      .returning();

    await db.insert(adminAuditLogs).values({
      actorId: req.user.id,
      action: updated.isActive ? "ACTIVATE_PRODUCT" : "HIDE_PRODUCT",
      entity: "products",
      entityId: productId,
      metadata: updated.name,
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to toggle product status" });
  }
});

// 5. جلب جميع الطلبات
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
    res.status(500).json({ error: "Failed to load orders" });
  }
});

// 6. تحديث حالة الطلب مع الخط الزمني + استرجاع المخزون إذا أُلغي
router.patch("/orders/:id/status", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status: nextStatus, note } = req.body;

    const updatedOrder = await db.transaction(async (tx) => {
      const [currentOrder] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!currentOrder) throw new Error("NOT_FOUND");

      const allowedNext = VALID_TRANSITIONS[currentOrder.status] || [];
      if (!allowedNext.includes(nextStatus)) {
        throw new Error(`Cannot change order status from '${currentOrder.status}' to '${nextStatus}'`);
      }

      const [updated] = await tx
        .update(orders)
        .set({ status: nextStatus })
        .where(eq(orders.id, orderId))
        .returning();

      // إذا قام المدير بإلغاء الطلب، نعيد المخزون مرة واحدة
      if (nextStatus === "cancelled") {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId));
        for (const item of items) {
          await tx
            .update(productVariants)
            .set({ stockQty: sql`${productVariants.stockQty} + ${item.quantity}` })
            .where(eq(productVariants.sku, item.sku));
        }
      }

      await tx.insert(orderStatusEvents).values({
        orderId,
        fromStatus: currentOrder.status,
        toStatus: nextStatus,
        actorId: req.user.id,
        note: note || `تحديث الحالة بواسطة الإدارة إلى ${nextStatus}`,
      });

      await tx.insert(adminAuditLogs).values({
        actorId: req.user.id,
        action: "UPDATE_ORDER_STATUS",
        entity: "orders",
        entityId: orderId,
        metadata: `${currentOrder.status} -> ${nextStatus}`,
      });

      return updated;
    });

    res.json(updatedOrder);
  } catch (err) {
    if (err.message === "NOT_FOUND") return res.status(404).json({ error: "Order not found" });
    res.status(400).json({ error: err.message });
  }
});

export default router;