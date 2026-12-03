import { Link } from "react-router-dom";

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero-modern">
        <div className="hero-copy">
          <p className="eyebrow">ALIS COSMETIX</p>
          <h1>تفاصيل صغيرة تبرز جمالك</h1>
          <p>
            اكتشفي تشكيلة مختارة من مستحضرات التجميل والعناية بالبشرة والشعر.
          </p>
          <Link className="button" to="/products">
            اكتشفي المنتجات
          </Link>
        </div>
        <div className="hero-art" aria-hidden="true">
          ALIS
        </div>
      </section>

      <section className="value-strip" aria-label="مميزات المتجر">
        <p>تجربة واضحة</p>
        <p>تسوّق سهل</p>
        <p>اختيارات متنوعة</p>
      </section>
    </main>
  );
}