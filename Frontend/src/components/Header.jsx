import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { api, formatJOD } from "../lib/api.js";

export function Header({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [quickResults, setQuickResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);

  const close = () => {
    setOpen(false);
    setShowDropdown(false);
  };

  // إغلاق القائمة أو البحث عند الضغط على Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // بحث سريع في الهيدر مع Debounce + AbortController
  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setQuickResults([]);
      setShowDropdown(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/products?search=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((data) => {
          setQuickResults(Array.isArray(data) ? data.slice(0, 4) : []);
          setShowDropdown(true);
        })
        .catch((err) => {
          if (err.name !== "AbortError") setQuickResults([]);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  return (
    <>
      <div className="announcement-bar">
        توصيل تجريبي مجاني داخل الأردن — تشكيلة ALIS COSMETIX المختارة
      </div>

      <header className="site-header">
        <div className="header-inner">
          <Link className="logo" to="/" onClick={close}>
            ALIS <span>COSMETIX</span>
          </Link>

          {/* البحث السريع */}
          <div className="header-search">
            <input
              type="search"
              aria-label="بحث سريع في المنتجات"
              placeholder="ابحثي عن منتج..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => quickResults.length > 0 && setShowDropdown(true)}
            />
            {showDropdown && (
              <div className="search-dropdown" role="listbox">
                {quickResults.length === 0 ? (
                  <p style={{ margin: "8px 12px", fontSize: "0.9rem", color: "var(--alis-muted)" }}>
                    لا توجد نتائج مطابقة
                  </p>
                ) : (
                  <>
                    {quickResults.map((item) => {
                      const price = item.variants?.[0]?.priceFils;
                      return (
                        <Link
                          key={item.id}
                          to={`/products/${item.id}`}
                          className="search-item"
                          onClick={() => {
                            setSearchTerm("");
                            close();
                          }}
                        >
                          <span>{item.name}</span>
                          <strong style={{ color: "var(--alis-plum)" }}>
                            {price != null ? formatJOD(price) : ""}
                          </strong>
                        </Link>
                      );
                    })}
                    <Link
                      to={`/products?search=${encodeURIComponent(searchTerm.trim())}`}
                      className="search-item"
                      style={{ justifyContent: "center", fontWeight: "bold", color: "var(--alis-plum)" }}
                      onClick={close}
                    >
                      عرض كل النتائج ←
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="main-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "إغلاق" : "القائمة"}
          </button>

          <nav
            id="main-nav"
            className={open ? "nav is-open" : "nav"}
            aria-label="القائمة الرئيسية"
          >
            <NavLink to="/" end onClick={close}>
              الرئيسية
            </NavLink>
            <NavLink to="/products" onClick={close}>
              المتجر
            </NavLink>
            {user && (
              <>
              <NavLink onClick="{close}" to="/wishlist">المفضلة</NavLink>
                <NavLink to="/cart" onClick={close}>
                  السلة
                </NavLink>
                <NavLink to="/orders" onClick={close}>
                  طلباتي
                </NavLink>
              </>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin" onClick={close}>
                الإدارة
              </NavLink>
            )}
            {!user ? (
              <>
                <NavLink to="/login" onClick={close}>
                  دخول
                </NavLink>
                <NavLink to="/register" onClick={close}>
                  حساب جديد
                </NavLink>
              </>
            ) : (
              <button
                type="button"
                className="nav-logout"
                onClick={() => {
                  close();
                  onLogout();
                }}
              >
                خروج ({user.fullName})
              </button>
            )}
          </nav>
        </div>
      </header>
    </>
  );
}