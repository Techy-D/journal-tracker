import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  ListChecks,
  Settings,
  Sparkles,
  LogOut,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/journal", label: "My Journal", icon: BookOpen },
  { to: "/habits", label: "Habits", icon: ListChecks },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const handleLogout = async () => {
    setSigningOut(true);
    setLogoutError("");

    const { error } = await signOut();

    if (error) {
      console.error("Sign out failed:", error);
      setLogoutError("Couldn't sign you out. Please try again.");
      setSigningOut(false);
    }
    // On success we do nothing here: the auth listener clears the session
    // and ProtectedRoute redirects to /login.
  };

  return (
    <>
      {/* Dim overlay (mobile/tablet only) */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-ink/30 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-blush-100 bg-white/90 px-5 py-6 backdrop-blur transition-transform duration-300 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-300 to-lav-300 text-white shadow-soft">
              <Sparkles size={22} />
            </div>
            <div>
              <p className="font-display text-xl font-semibold leading-none text-ink">
                Journal
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-lav-400">
                Tracker
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-ink-soft hover:bg-blush-50 lg:hidden"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-blush-100 to-lav-100 text-lav-600 shadow-soft"
                    : "text-ink-soft hover:bg-cream-100 hover:text-ink"
                }`
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Logout + footer note */}
        <div className="mt-auto flex flex-col gap-3">
          <div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-ink-soft transition-all hover:bg-blush-50 hover:text-blush-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut size={20} />
              {signingOut ? "Signing out…" : "Log out"}
            </button>
            {logoutError && (
              <p
                role="alert"
                className="mt-2 px-4 text-xs font-semibold text-blush-500"
              >
                {logoutError}
              </p>
            )}
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-cream-100 to-blush-50 p-4 text-center">
            <p className="font-display text-sm font-semibold text-ink">
              Today is a fresh page
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Write a little, breathe a lot.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}