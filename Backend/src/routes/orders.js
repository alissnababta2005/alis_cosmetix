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
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { calculateCartQuote } from "./checkout.js";

const router = Router();
router.use(requireAuth);

// عرض طلبات المستخدم الحالي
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

// إنشاء طلب جديد مع دعم الكوبون والشحن و Idempotency-Key
router.post("/", async (req, res) => {
  try {
    const { address, couponCode, shippingMethodId } = req.body;
    const idempotencyKey = (req.headers["idempotency-key"] || "").trim();

    if (!address || !address.recipient || !address.phone || !address.city || !address.street) {
      return res.status(400).json({ error: "يرجى تعبئة جميع حقول عنوان التوصيل." });
    }

    // 1. فحص Idempotency-Key لمنع ازدواج الطلب عند النقر المتكرر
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

    // 2. حساب المجموع والخصم والشحن في الخادم
    const quote = await calculateCartQuote(req.user.id, couponCode, shippingMethodId);

    if (quote.items.length === 0) {
      return res.status(400).json({ error: "السلة فارغة." });
    }

    const addressText = `${address.recipient} | ${address.phone} | ${address.city} - ${address.street}${
      quote.appliedCoupon ? ` [Coupon: ${quote.appliedCoupon.code}]` : ""
    }`;

    // 3. تنفيذ الطلب وتحديث المخزون في معاملة واحدة (Transaction)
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

      // تحديث عداد استخدام الكوبون إن وُجد
      if (quote.appliedCoupon) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, quote.appliedCoupon.id));
      }

      // حفظ مفتاح منع التكرار
      if (idempotencyKey) {
        await tx.insert(checkoutIdempotency).values({
          key: idempotencyKey,
          userId: req.user.id,
          orderId: newOrder.id,
        });
      }

      // تفريغ السلة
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

export default router;