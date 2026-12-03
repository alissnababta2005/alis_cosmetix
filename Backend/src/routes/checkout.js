import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  cartItems,
  productVariants,
  products,
  coupons,
  shippingMethods,
} from "../db/schema.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// دالة مركزية لحساب المجموع والخصم والشحن في الخادم فقط
export async function calculateCartQuote(userId, couponCode = "", shippingMethodId = null) {
  const rows = await db
    .select({
      cartItemId: cartItems.id,
      quantity: cartItems.quantity,
      variantId: productVariants.id,
      sku: productVariants.sku,
      shade: productVariants.shade,
      sizeLabel: productVariants.sizeLabel,
      priceFils: productVariants.priceFils,
      stockQty: productVariants.stockQty,
      productName: products.name,
      isActive: products.isActive,
    })
    .from(cartItems)
    .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(eq(cartItems.userId, userId));

  const subtotalFils = rows.reduce((sum, item) => sum + item.priceFils * item.quantity, 0);

  // حساب الشحن (افتراضي 2.000 دينار للطلبات أقل من 35 دينار، ومجاني فوق ذلك إذا لم تُحدد طريقة)
  let shippingFils = subtotalFils >= 35000 || subtotalFils === 0 ? 0 : 2000;
  let selectedShipping = null;

  if (shippingMethodId) {
    const [method] = await db
      .select()
      .from(shippingMethods)
      .where(and(eq(shippingMethods.id, Number(shippingMethodId)), eq(shippingMethods.active, true)));
    if (method) {
      shippingFils = method.priceFils;
      selectedShipping = method;
    }
  }

  // التحقق من الكوبون وحساب الخصم
  let discountFils = 0;
  let appliedCoupon = null;
  let couponMessage = null;

  const cleanCode = (couponCode || "").trim().toUpperCase();
  if (cleanCode) {
    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, cleanCode));
    const now = new Date();

    if (!coupon || !coupon.active) {
      throw new Error("كود الخصم غير صالح أو غير مفعل.");
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
      throw new Error("انتهت صلاحية كود الخصم.");
    }
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
      throw new Error("تم الوصول للحد الأقصى لاستخدام هذا الكوبون.");
    }
    if (subtotalFils < coupon.minSubtotalFils) {
      throw new Error(
        `الحد الأدنى لتطبيق هذا الكوبون هو ${(coupon.minSubtotalFils / 1000).toFixed(3)} JOD.`
      );
    }

    if (coupon.type === "PERCENT") {
      discountFils = Math.round((subtotalFils * coupon.value) / 100);
      if (coupon.maxDiscountFils != null && discountFils > coupon.maxDiscountFils) {
        discountFils = coupon.maxDiscountFils;
      }
    } else {
      discountFils = Math.min(subtotalFils, coupon.value);
    }

    appliedCoupon = coupon;
    couponMessage = `تم تطبيق الكوبون ${coupon.code} بنجاح!`;
  }

  const totalFils = Math.max(0, subtotalFils - discountFils + shippingFils);

  return {
    items: rows,
    subtotalFils,
    discountFils,
    shippingFils,
    totalFils,
    appliedCoupon,
    selectedShipping,
    couponMessage,
  };
}

// 1. جلب طرق الشحن المتاحة
router.get("/shipping-methods", async (_req, res) => {
  try {
    const methods = await db
      .select()
      .from(shippingMethods)
      .where(eq(shippingMethods.active, true));
    res.json(methods);
  } catch (err) {
    res.status(500).json({ error: "Failed to load shipping methods" });
  }
});

// 2. تقدير السلة قبل الطلب (POST /api/checkout/quote)
router.post("/checkout/quote", requireAuth, async (req, res) => {
  try {
    const { couponCode, shippingMethodId } = req.body;
    const quote = await calculateCartQuote(req.user.id, couponCode, shippingMethodId);
    res.json({
      subtotalFils: quote.subtotalFils,
      discountFils: quote.discountFils,
      shippingFils: quote.shippingFils,
      totalFils: quote.totalFils,
      couponCode: quote.appliedCoupon?.code || null,
      couponMessage: quote.couponMessage,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 3. إدارة الكوبونات من قِبل الإدارة (LAB 18)
router.get("/admin/coupons", requireAuth, requireAdmin, async (_req, res) => {
  const list = await db.select().from(coupons).orderBy(desc(coupons.id));
  res.json(list);
});

router.post("/admin/coupons", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { code, type, value, maxDiscountJOD, minSubtotalJOD, usageLimit, expiresAt } = req.body;
    if (!code || !type || !value) {
      return res.status(400).json({ error: "Missing coupon fields" });
    }

    const numericValue =
      type === "PERCENT" ? Number(value) : Math.round(Number(value) * 1000);

    const [created] = await db
      .insert(coupons)
      .values({
        code: code.trim().toUpperCase(),
        type,
        value: numericValue,
        maxDiscountFils: maxDiscountJOD ? Math.round(Number(maxDiscountJOD) * 1000) : null,
        minSubtotalFils: minSubtotalJOD ? Math.round(Number(minSubtotalJOD) * 1000) : 0,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        active: true,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    res.status(409).json({ error: "Coupon code already exists or invalid data" });
  }
});

export default router;