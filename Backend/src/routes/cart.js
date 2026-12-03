import { Router } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  cartItems,
  productVariants,
  products,
  orders,
  orderItems,
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// جميع مسارات السلة والطلبات تتطلب تسجيل الدخول
router.use(requireAuth);

// 1. جلب محتويات سلة المستخدم الحالي
router.get("/cart", async (req, res) => {
  try {
    const rows = await db
      .select({
        id: cartItems.id,
        quantity: cartItems.quantity,
        variantId: productVariants.id,
        shade: productVariants.shade,
        sizeLabel: productVariants.sizeLabel,
        priceFils: productVariants.priceFils,
        stockQty: productVariants.stockQty,
        productId: products.id,
        productName: products.name,
        imageUrl: products.imageUrl,
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(eq(cartItems.userId, req.user.id));

    const totalFils = rows.reduce((sum, item) => sum + item.priceFils * item.quantity, 0);
    res.json({ items: rows, totalFils });
  } catch (err) {
    console.error("Fetch cart error:", err);
    res.status(500).json({ error: "Failed to load cart" });
  }
});

// 2. إضافة منتج (Variant) إلى السلة أو زيادة كميته
router.post("/cart/items", async (req, res) => {
  try {
    const variantId = Number(req.body.variantId);
    const quantity = Math.max(1, Number(req.body.quantity || 1));

    if (!Number.isInteger(variantId) || variantId <= 0) {
      return res.status(400).json({ error: "Valid variantId is required" });
    }

    const [variant] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));

    if (!variant) {
      return res.status(404).json({ error: "Product variant not found" });
    }

    const [existing] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.userId, req.user.id), eq(cartItems.variantId, variantId)));

    const newQty = (existing ? existing.quantity : 0) + quantity;
    if (newQty > variant.stockQty) {
      return res.status(400).json({ error: `Only ${variant.stockQty} items available in stock` });
    }

    if (existing) {
      await db
        .update(cartItems)
        .set({ quantity: newQty })
        .where(eq(cartItems.id, existing.id));
    } else {
      await db.insert(cartItems).values({
        userId: req.user.id,
        variantId,
        quantity,
      });
    }

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error("Add to cart error:", err);
    res.status(500).json({ error: "Failed to add item to cart" });
  }
});

// 3. حذف عنصر من السلة
router.delete("/cart/items/:id", async (req, res) => {
  try {
    const itemId = Number(req.params.id);
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, req.user.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete cart item error:", err);
    res.status(500).json({ error: "Failed to remove item" });
  }
});

// 4. إتمام الطلب (Checkout) وإنشاء فاتورة وتفريغ السلة
router.post("/checkout", async (req, res) => {
  try {
    const { shippingAddress, phone } = req.body;
    if (!shippingAddress || !phone) {
      return res.status(400).json({ error: "Shipping address and phone number are required" });
    }

    const items = await db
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
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(eq(cartItems.userId, req.user.id));

    if (items.length === 0) {
      return res.status(400).json({ error: "Your cart is empty" });
    }

    for (const item of items) {
      if (item.quantity > item.stockQty) {
        return res.status(400).json({
          error: `Insufficient stock for ${item.productName}`,
        });
      }
    }

    const totalFils = items.reduce((sum, i) => sum + i.priceFils * i.quantity, 0);

    const [order] = await db
      .insert(orders)
      .values({
        userId: req.user.id,
        status: "pending",
        totalFils,
        addressSnapshot: `${shippingAddress.trim()} | Phone: ${phone.trim()}`,
      })
      .returning();

    for (const item of items) {
      const variantLabel = [item.shade, item.sizeLabel].filter(Boolean).join(" - ") || "Standard";

      await db.insert(orderItems).values({
        orderId: order.id,
        sku: item.sku,
        productName: item.productName,
        variantLabel,
        quantity: item.quantity,
        unitPriceFils: item.priceFils,
        lineTotalFils: item.priceFils * item.quantity,
      });

      await db
        .update(productVariants)
        .set({ stockQty: sql`${productVariants.stockQty} - ${item.quantity}` })
        .where(eq(productVariants.id, item.variantId));
    }

    await db.delete(cartItems).where(eq(cartItems.userId, req.user.id));

    res.status(201).json({ order });
  } catch (err) {
    console.error("Checkout error:", err);
    res.status(500).json({ error: "Checkout failed" });
  }
});

// 5. جلب طلبات المستخدم السابقة
router.get("/orders", async (req, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.user.id));
    res.json(userOrders);
  } catch (err) {
    console.error("Fetch orders error:", err);
    res.status(500).json({ error: "Failed to load orders" });
  }
});

export default router;