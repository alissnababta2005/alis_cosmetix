import express from "express";

export const app = express();

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, project: "ALIS COSMETIX" });
});

app.get("/api/about", (_req, res) => {
  res.json({
    name: "ALIS COSMETIX",
    description: "Online store for makeup, skincare, and hair essentials."
  });
});