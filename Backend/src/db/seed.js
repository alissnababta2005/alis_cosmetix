import { db } from "./client.js";
import { categories, brands, products, productVariants } from "./schema.js";

async function seed() {
  console.log("Seeding database...");

  const insertedCategories = await db
    .insert(categories)
    .values([
      { name: "Lips", slug: "lips" },
      { name: "Skincare", slug: "skincare" },
      { name: "Face", slug: "face" },
      { name: "Hair", slug: "hair" },
    ])
    .onConflictDoNothing()
    .returning();

  const [brand] = await db
    .insert(brands)
    .values([{ name: "ALIS Signature", slug: "alis-signature" }])
    .onConflictDoNothing()
    .returning();

  if (insertedCategories.length > 0) {
    const lipsCat = insertedCategories.find((c) => c.slug === "lips");
    const skinCat = insertedCategories.find((c) => c.slug === "skincare");

    const [lipstick] = await db
      .insert(products)
      .values({
        name: "ALIS Velvet Lipstick",
        slug: "alis-velvet-lipstick",
        description: "Rich matte velvet finish with long-lasting hydration.",
        categoryId: lipsCat.id,
        brandId: brand?.id,
        imageUrl: "https://placehold.co/300x220/4b2639/fdfaf9?text=Velvet+Lipstick",
      })
      .returning();

    await db.insert(productVariants).values([
      {
        productId: lipstick.id,
        sku: "ALIS-LIP-ROSE",
        shade: "Rose",
        sizeLabel: "3.5g",
        priceFils: 12500,
        stockQty: 20,
      },
      {
        productId: lipstick.id,
        sku: "ALIS-LIP-PLUM",
        shade: "Deep Plum",
        sizeLabel: "3.5g",
        priceFils: 13000,
        stockQty: 15,
      },
    ]);

    const [serum] = await db
      .insert(products)
      .values({
        name: "Hydrating Rose Serum",
        slug: "hydrating-rose-serum",
        description: "Lightweight botanical serum for glowing skin.",
        categoryId: skinCat.id,
        brandId: brand?.id,
        imageUrl: "https://placehold.co/300x220/ab5d80/fdfaf9?text=Rose+Serum",
      })
      .returning();

    await db.insert(productVariants).values([
      {
        productId: serum.id,
        sku: "ALIS-SER-30ML",
        shade: "Clear",
        sizeLabel: "30ml",
        priceFils: 18000,
        stockQty: 12,
      },
    ]);
  }

  console.log("Seed completed successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});