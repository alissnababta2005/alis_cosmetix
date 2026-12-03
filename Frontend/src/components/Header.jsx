import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

export function Header({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="logo" to="/" onClick={close}>
          ALIS <span>COSMETIX</span>
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "إغلاق القائمة" : "القائمة"}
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
            المنتجات
          </NavLink>
          {user && (
            <>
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
  );
}