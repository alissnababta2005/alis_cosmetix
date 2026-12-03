import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  wishlistItems,
  reviews,
  products,
  productVariants,
  orders,
  orderItems,
  users,
} from "../db/schema.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// ==================== 1. المفضلة (WISHLIST) ====================

// جلب مفضلة المستخدم الحالي
router.get("/wishlist", requireAuth, async (req, res) => {
  try {
    const rows = await db
      .select({
        id: wishlistItems.id,
        productId: products.id,
        name: products.name,
        imageUrl: products.imageUrl,
        isActive: products.isActive,
        createdAt: wishlistItems.createdAt,
      })
      .from(wishlistItems)
      .innerJoin(products, eq(wishlistItems.productId, products.id))
      .where(eq(wishlistItems.userId, req.user.id))
      .orderBy(desc(wishlistItems.id));

    const allVariants = await db.select().from(productVariants);
    const enriched = rows.map((item) => ({
      ...item,
      variants: allVariants.filter((v) => v.productId === item.productId),
    }));

    res.json(enriched);
  } catch (err) {
    console.error("Wishlist get error:", err);
    res.status(500).json({ error: "Failed to load wishlist" });
  }
});

// إضافة أو تبديل منتج في المفضلة
router.post("/wishlist/items", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.body.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: "Invalid productId" });
    }

    const [prod] = await db.select().from(products).where(eq(products.id, productId));
    if (!prod || !prod.isActive) {
      return res.status(404).json({ error: "Product not available" });
    }

    const existing = await db
      .select()
      .from(wishlistItems)
      .where(
        and(
          eq(wishlistItems.userId, req.user.id),
          eq(wishlistItems.productId, productId)
        )
      );

    if (existing.length > 0) {
      await db
        .delete(wishlistItems)
        .where(eq(wishlistItems.id, existing[0].id));
      return res.json({ saved: false });
    }

    await db.insert(wishlistItems).values({
      userId: req.user.id,
      productId,
    });

    res.status(201).json({ saved: true });
  } catch (err) {
    console.error("Wishlist toggle error:", err);
    res.status(500).json({ error: "Failed to update wishlist" });
  }
});

// حذف منتج من المفضلة
router.delete("/wishlist/items/:productId", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    await db
      .delete(wishlistItems)
      .where(
        and(
          eq(wishlistItems.userId, req.user.id),
          eq(wishlistItems.productId, productId)
        )
      );
    res.json({ ok: true });
  } catch (err) {
    console.error("Wishlist delete error:", err);
    res.status(500).json({ error: "Failed to remove item" });
  }
});

// ==================== 2. التقييمات (REVIEWS) ====================

// جلب التقييمات المعتمدة لمنتج معين مع المتوسط
router.get("/products/:id/reviews", async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const list = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        title: reviews.title,
        body: reviews.body,
        createdAt: reviews.createdAt,
        authorName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(and(eq(reviews.productId, productId), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.id));

    const avgRating =
      list.length > 0
        ? Number((list.reduce((sum, r) => sum + r.rating, 0) / list.length).toFixed(1))
        : 0;

    res.json({ reviews: list, average: avgRating, count: list.length });
  } catch (err) {
    console.error("Reviews get error:", err);
    res.status(500).json({ error: "Failed to load reviews" });
  }
});

// إضافة تقييم موثق (للمشترين الذين استلموا المنتج delivered فقط)
router.post("/products/:id/reviews", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const rating = Number(req.body.rating);
    const title = (req.body.title || "").trim();
    const body = (req.body.body || "").trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "التقييم يجب أن يكون بين 1 و 5 نجوم" });
    }
    if (title.length < 3 || body.length < 5) {
      return res.status(400).json({ error: "يرجى كتابة عنوان وتعليق واضحين" });
    }

    // التحقق من الشراء المؤكد (طلب حالته delivered يحتوي على هذا المنتج)
    const variantsForProduct = await db
      .select({ sku: productVariants.sku })
      .from(productVariants)
      .where(eq(productVariants.productId, productId));
    const skus = variantsForProduct.map((v) => v.sku);

    const userOrders = await db
      .select({ sku: orderItems.sku })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(eq(orders.userId, req.user.id), eq(orders.status, "delivered")));

    const hasPurchased = userOrders.some((item) => skus.includes(item.sku));
    if (!hasPurchased) {
      return res.status(403).json({
        error: "يمكن تقييم المنتج فقط بعد شرائه وتأكيد استلام الطلب (Delivered).",
      });
    }

    const [created] = await db
      .insert(reviews)
      .values({
        userId: req.user.id,
        productId,
        rating,
        title,
        body,
        status: "approved",
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    if (String(err).includes("unique")) {
      return res.status(409).json({ error: "لقد قمتِ بتقييم هذا المنتج مسبقًا." });
    }
    console.error("Review create error:", err);
    res.status(500).json({ error: "Failed to submit review" });
  }
});

// إشراف الإدارة على التقييمات
router.patch("/admin/reviews/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    const [updated] = await db
      .update(reviews)
      .set({ status })
      .where(eq(reviews.id, id))
      .returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to moderate review" });
  }
});

export default router;