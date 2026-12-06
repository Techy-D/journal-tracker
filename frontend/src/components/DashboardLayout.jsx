import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Menu, Sparkles } from "lucide-react";
import Sidebar from "./Sidebar";

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-hidden bg-cream-50">
      {/* Dreamy background blobs */}
      <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-blush-100/70 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 -left-24 h-96 w-96 rounded-full bg-lav-100/70 blur-3xl" />

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Top bar (mobile/tablet only) */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-blush-100 bg-cream-50/80 px-4 py-3 backdrop-blur lg:hidden">
        <button
          onClick={() => setSidebarOpen(true)}
          className="rounded-2xl bg-white p-2.5 text-lav-600 shadow-soft"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-blush-400" />
          <span className="font-display text-lg font-semibold">
            Journal Tracker
          </span>
        </div>
        <div className="w-10" />
      </header>

      <main className="relative px-4 py-6 sm:px-8 sm:py-10 lg:ml-64 lg:px-12">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}