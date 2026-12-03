import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { ProductCard } from "../components/ProductCard.jsx";
import { ProductSkeleton } from "../components/ProductSkeleton.jsx";

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api("/categories"), api("/products")])
      .then(([cats, prods]) => {
        if (!active) return;
        setCategories(Array.isArray(cats) ? cats : []);
        setFeatured(Array.isArray(prods) ? prods.slice(0, 4) : []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main id="main-content">
      {/* 1. Editorial Hero */}
      <section className="hero-editorial">
        <div>
          <p className="eyebrow">ALIS COSMETIX • BEAUTY EDITORIAL</p>
          <h1>إطلالة متوازنة تبرز جمالك الطبيعي</h1>
          <p>
            مجموعة مختارة بعناية من مستحضرات المكياج والعناية بالبشرة والشعر
            بتركيبات لطيفة ودرجات تناسب كل يوم.
          </p>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <Link className="button" to="/products">
              تسوّقي الآن
            </Link>
            <a className="button-outline" href="#featured-section">
              اكتشفي المختارات
            </a>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          ALIS
        </div>
      </section>

      {/* 2. الفئات الحقيقية من قاعدة البيانات */}
      {categories.length > 0 && (
        <section className="section-block" aria-label="تصفحي حسب الفئة">
          <div className="section-head">
            <h2>تصفحي حسب الفئة</h2>
            <Link to="/products" style={{ color: "var(--alis-plum)", fontWeight: 700 }}>
              عرض الكل ←
            </Link>
          </div>
          <div className="category-tiles">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="category-tile"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3. المنتجات المختارة (Featured Products) */}
      <section id="featured-section" className="section-block" aria-label="منتجات مختارة">
        <div className="section-head">
          <h2>منتجات مختارة لكِ</h2>
          <Link to="/products" style={{ color: "var(--alis-plum)", fontWeight: 700 }}>
            جميع المنتجات ←
          </Link>
        </div>

        {loading ? (
          <div className="product-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <ProductSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="state-message" role="alert">
            <p>تعذر تحميل المنتجات المختارة حالياً ({error}).</p>
            <Link className="button" to="/products">
              الانتقال إلى صفحة المنتجات
            </Link>
          </div>
        ) : featured.length === 0 ? (
          <div className="state-message">
            <p>لا توجد منتجات متاحة حالياً.</p>
          </div>
        ) : (
          <div className="product-grid">
            {featured.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        )}
      </section>

      {/* 4. قصة العلامة وثقة التسوق */}
      <section className="section-block">
        <div className="brand-story">
          <p className="eyebrow">فلسفتنا</p>
          <h2 style={{ margin: 0, color: "var(--alis-plum)" }}>
            جمال بسيط، شفاف، ومصمم لراحتك
          </h2>
          <p style={{ margin: 0, color: "var(--alis-muted)", maxWidth: "68ch" }}>
            في ALIS COSMETIX نؤمن أن اختيار مستحضرات التجميل يجب أن يكون تجربة
            واضحة وخالية من التعقيد؛ لذلك نعرض كل درجة لون وحجم وسعر ومخزون
            بشفافية كاملة لتختاري ما يناسبك بثقة.
          </p>
        </div>
      </section>

      <section className="section-block" aria-label="مميزات المتجر">
        <div className="trust-strip">
          <div className="trust-card">
            <h3>تحديث فوري للمخزون</h3>
            <p>تأكدي من توفر درجتك المفضلة قبل إتمام الطلب.</p>
          </div>
          <div className="trust-card">
            <h3>أسعار واضحة بالدينار</h3>
            <p>تسعير شفاف بالدينار الأردني (JOD) دون مفاجآت.</p>
          </div>
          <div className="trust-card">
            <h3>تتبع سهل للطلبات</h3>
            <p>تابعي حالة طلبك خطوة بخطوة من حسابك الشخصي.</p>
          </div>
        </div>
      </section>
      {/* 5. الأسئلة الشائعة وسياسات المتجر (LAB 21) */}
      <section className="section-block" aria-label="الأسئلة الشائعة">
        <div className="brand-story">
          <h2 style={{ margin: "0 0 12px", color: "var(--alis-plum)" }}>
            الأسئلة الشائعة وسياسات الطلب
          </h2>
          <details style={{ borderBottom: "1px solid var(--alis-border)", paddingBlock: "10px" }}>
            <summary style={{ fontWeight: 700, cursor: "pointer" }}>
              كيف يتم احتساب الأسعار والشحن؟
            </summary>
            <p style={{ color: "var(--alis-muted)", margin: "8px 0 0" }}>
              جميع الأسعار معروضة بالدينار الأردني (JOD) شاملة الضريبة، والشحن التجريبي مجاني للطلبات بقيمة 35 دينار فأكثر.
            </p>
          </details>
          <details style={{ borderBottom: "1px solid var(--alis-border)", paddingBlock: "10px" }}>
            <summary style={{ fontWeight: 700, cursor: "pointer" }}>
              هل يمكنني إلغاء الطلب بعد تأكيده؟
            </summary>
            <p style={{ color: "var(--alis-muted)", margin: "8px 0 0" }}>
              نعم، يمكنكِ إلغاء الطلب من صفحة «طلباتي» طالما كانت حالته بانتظار المعالجة (Pending) أو قيد التجهيز (Processing).
            </p>
          </details>
          <details style={{ paddingBlock: "10px" }}>
            <summary style={{ fontWeight: 700, cursor: "pointer" }}>
              ملاحظة حول درجات الألوان والنسخة التدريبية
            </summary>
            <p style={{ color: "var(--alis-muted)", margin: "8px 0 0" }}>
              قد تختلف درجات الألوان بشكل طفيف حسب إعدادات الشاشة. هذه النسخة مخصصة للتدريب والتقييم التقني ولا تتضمن تحصيلًا ماليًا حقيقيًا.
            </p>
          </details>
        </div>
      </section>
    </main>
  );
}