import { Router } from "express";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  orders,
  orderItems,
  cartItems,
  productVariants,
  coupons,
  checkoutIdempotency,
  orderStatusEvents,
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { calculateCartQuote } from "./checkout.js";

const router = Router();
router.use(requireAuth);

// 1. عرض طلبات المستخدم الحالي
router.get("/me", async (req, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.user.id))
      .orderBy(desc(orders.id));

    res.json(userOrders);
  } catch (err) {
    console.error("Get my orders error:", err);
    res.status(500).json({ error: "Failed to load orders" });
  }
});

// 2. إنشاء طلب جديد مع دعم الكوبون والشحن و Idempotency-Key
router.post("/", async (req, res) => {
  try {
    const { address, couponCode, shippingMethodId } = req.body;
    const idempotencyKey = (req.headers["idempotency-key"] || "").trim();

    if (!address || !address.recipient || !address.phone || !address.city || !address.street) {
      return res.status(400).json({ error: "يرجى تعبئة جميع حقول عنوان التوصيل." });
    }

    if (idempotencyKey) {
      const [existingKey] = await db
        .select()
        .from(checkoutIdempotency)
        .where(
          and(
            eq(checkoutIdempotency.key, idempotencyKey),
            eq(checkoutIdempotency.userId, req.user.id)
          )
        );
      if (existingKey) {
        const [existingOrder] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, existingKey.orderId));
        return res.status(200).json({ order: existingOrder, deduplicated: true });
      }
    }

    const quote = await calculateCartQuote(req.user.id, couponCode, shippingMethodId);

    if (quote.items.length === 0) {
      return res.status(400).json({ error: "السلة فارغة." });
    }

    const addressText = `${address.recipient} | ${address.phone} | ${address.city} - ${address.street}${
      quote.appliedCoupon ? ` [Coupon: ${quote.appliedCoupon.code}]` : ""
    }`;

    const createdOrder = await db.transaction(async (tx) => {
      for (const item of quote.items) {
        if (!item.isActive) {
          throw new Error(`المنتج "${item.productName}" لم يعد متاحًا.`);
        }
        const updated = await tx
          .update(productVariants)
          .set({
            stockQty: sql`${productVariants.stockQty} - ${item.quantity}`,
          })
          .where(
            and(
              eq(productVariants.id, item.variantId),
              gte(productVariants.stockQty, item.quantity)
            )
          )
          .returning({ id: productVariants.id });

        if (!updated.length) {
          throw new Error(`الكمية المطلوبة غير متوفرة للمنتج "${item.productName}".`);
        }
      }

      const [newOrder] = await tx
        .insert(orders)
        .values({
          userId: req.user.id,
          addressSnapshot: addressText,
          totalFils: quote.totalFils,
          status: "pending",
        })
        .returning();

      for (const item of quote.items) {
        await tx.insert(orderItems).values({
          orderId: newOrder.id,
          sku: item.sku,
          unitPriceFils: item.priceFils,
          quantity: item.quantity,
          lineTotalFils: item.priceFils * item.quantity,
        });
      }

      if (quote.appliedCoupon) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, quote.appliedCoupon.id));
      }

      if (idempotencyKey) {
        await tx.insert(checkoutIdempotency).values({
          key: idempotencyKey,
          userId: req.user.id,
          orderId: newOrder.id,
        });
      }

      await tx.delete(cartItems).where(eq(cartItems.userId, req.user.id));

      return newOrder;
    });

    res.status(201).json({ order: createdOrder });
  } catch (err) {
    console.error("Create order error:", err);
    const isStockOrValidation =
      err.message.includes("غير متوفرة") ||
      err.message.includes("كود الخصم") ||
      err.message.includes("الحد الأدنى");
    res.status(isStockOrValidation ? 409 : 400).json({ error: err.message });
  }
});

// 3. عرض تفاصيل طلب محدد مع الخط الزمني (GET /api/orders/:id)
router.get("/:id", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: "رقم الطلب غير صالح" });
    }

    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) {
      return res.status(404).json({ error: "الطلب غير موجود" });
    }

    if (order.userId !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ error: "غير مصرح لك بعرض هذا الطلب" });
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    const timeline = await db
      .select()
      .from(orderStatusEvents)
      .where(eq(orderStatusEvents.orderId, orderId))
      .orderBy(desc(orderStatusEvents.id));

    res.json({ order, items, timeline });
  } catch (err) {
    console.error("Order details error:", err);
    res.status(500).json({ error: "تعذر تحميل تفاصيل الطلب" });
  }
});

// 4. إلغاء الطلب من قِبل العميل واسترجاع المخزون مرة واحدة (POST /api/orders/:id/cancel)
router.post("/:id/cancel", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const reason = (req.body?.reason || "إلغاء بناءً على طلب العميل").trim();

    const updatedOrder = await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!order) throw new Error("الطلب غير موجود");
      if (order.userId !== req.user.id && req.user.role !== "admin") {
        throw new Error("FORBIDDEN");
      }
      if (!["pending", "processing"].includes(order.status)) {
        throw new Error(`لا يمكن إلغاء الطلب في حالته الحالية (${order.status}).`);
      }

      const [cancelled] = await tx
        .update(orders)
        .set({ status: "cancelled" })
        .where(and(eq(orders.id, orderId), eq(orders.status, order.status)))
        .returning();

      if (!cancelled) {
        throw new Error("تم إلغاء الطلب مسبقًا.");
      }

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      for (const item of items) {
        await tx
          .update(productVariants)
          .set({
            stockQty: sql`${productVariants.stockQty} + ${item.quantity}`,
          })
          .where(eq(productVariants.sku, item.sku));
      }

      await tx.insert(orderStatusEvents).values({
        orderId,
        fromStatus: order.status,
        toStatus: "cancelled",
        actorId: req.user.id,
        note: reason,
      });

      return cancelled;
    });

    res.json({ order: updatedOrder });
  } catch (err) {
    if (err.message === "FORBIDDEN") {
      return res.status(403).json({ error: "غير مصرح لك بإلغاء هذا الطلب" });
    }
    res.status(409).json({ error: err.message });
  }
});

export default router;