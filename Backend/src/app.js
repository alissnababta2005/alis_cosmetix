import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import productsRouter from "./routes/products.js";
import authRouter from "./routes/auth.js";
import cartRouter from "./routes/cart.js";
import adminRouter from "./routes/admin.js";
import engagementRoutes from "./routes/engagement.js";
import checkoutRoutes from "./routes/checkout.js";
export const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, project: "ALIS COSMETIX" });
});

app.get("/api/about", (_req, res) => {
  res.json({
    name: "ALIS COSMETIX",
    description: "Online store for makeup, skincare, and hair essentials.",
  });
});

app.use("/api/auth", authRouter);
app.use("/api", productsRouter);
app.use("/api", cartRouter);
app.use("/api/admin", adminRouter);
app.use("/api", engagementRoutes);
app.use("/api", checkoutRoutes);