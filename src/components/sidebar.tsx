"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import NotificationsBell from "@/components/notifications-bell";

/**
 * Simple client navigation: one flat list, at most ~7 items.
 *
 * - Pages that used to be separate menu entries (Follow-ups, FAQs, Team, ...) now live
 *   as tabs under their parent item (see section-tabs.tsx). Their URLs are unchanged.
 * - `module` hides an item when the business type does not use that feature.
 * - `agency` items are only shown to the platform admin (also while impersonating a client).
 */
export type NavItem = {
  href: string;
  labelKey?: string;
  defaultLabel: string;
  module?: string;
  /** Route prefixes that keep this item highlighted (tabs of the same section). */
  match?: string[];
  agency?: boolean;
  /** Feather-style icon path(s) */
  icon: string[];
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/desk", defaultLabel: "Today", icon: ["M12 2a10 10 0 100 20 10 10 0 000-20z", "M12 6v6l4 2"] },
  {
    href: "/chats",
    defaultLabel: "Chats",
    labelKey: "chats",
    icon: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
  },
  {
    href: "/orders",
    defaultLabel: "Orders",
    labelKey: "orders",
    module: "orders",
    icon: ["M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z", "M3 6h18", "M16 10a4 4 0 0 1-8 0"],
  },
  {
    href: "/appointments",
    defaultLabel: "Bookings",
    labelKey: "appointments",
    module: "appointments",
    match: ["/appointments", "/services"],
    icon: ["M3 6a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2z", "M16 2v4M8 2v4M3 10h18"],
  },
  {
    href: "/leads",
    defaultLabel: "Enquiries",
    labelKey: "leads",
    module: "leads",
    icon: ["M22 3H2l8 9.46V19l4 2v-8.54z"],
  },
  {
    href: "/outreach",
    defaultLabel: "Outreach",
    module: "outreach",
    icon: ["M22 2L11 13", "M22 2l-7 20-4-9-9-4z"],
  },
  {
    href: "/catalog",
    defaultLabel: "Products",
    labelKey: "catalog",
    module: "catalog",
    icon: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M14 14h7v7h-7z", "M3 14h7v7H3z"],
  },
  {
    href: "/contacts",
    defaultLabel: "Customers",
    labelKey: "customers",
    match: ["/contacts", "/followups", "/broadcasts", "/analytics"],
    icon: ["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M12 3a4 4 0 100 8 4 4 0 000-8z"],
  },
  {
    href: "/assistant",
    defaultLabel: "AI Training",
    match: ["/assistant", "/faqs", "/media", "/data"],
    icon: ["M5 11h14a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2z", "M12 7V5", "M12 5a1 1 0 100-2 1 1 0 000 2z"],
  },
  {
    href: "/settings",
    defaultLabel: "Settings",
    match: ["/settings", "/whatsapp", "/team", "/integrations"],
    icon: ["M12 8a4 4 0 100 8 4 4 0 000-8z", "M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"],
  },
  // Agency-only tools (hidden from clients)
  {
    href: "/ads",
    defaultLabel: "Ad playbooks (agency)",
    module: "ads",
    agency: true,
    icon: ["M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"],
  },
  {
    href: "/safety",
    defaultLabel: "Safety (agency)",
    agency: true,
    icon: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
  },
];

// Kept for any code that still imports the old flat registry.
export const NAV_REGISTRY: NavItem[] = NAV_ITEMS;

type Props = {
  session: { name: string; email: string; superAdmin: boolean; role: string };
  tenant: {
    name: string;
    status: string;
    plan: string;
    waStatus: string | null;
    repliesUsed: number;
    replyLimit: number | null;
    trialEndsAt: string | null;
    safetyWarning?: boolean;
  };
  modules?: string[];
  labels?: Record<string, string>;
};

function NavIcon({ paths, className = "w-4 h-4" }: { paths: string[]; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export default function Sidebar({ session, tenant, modules = [], labels = {} }: Props) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const connected = tenant.waStatus === "connected";
  const trialDays = tenant.trialEndsAt
    ? Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86400000)
    : null;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isItemVisible = (item: NavItem) => {
    if (item.agency) return session.superAdmin;
    if (!item.module) return true;
    return modules.includes(item.module);
  };

  const isItemActive = (item: NavItem) => {
    const prefixes = item.match ?? [item.href];
    return prefixes.some((p) => path === p || path.startsWith(p + "/"));
  };

  const mainItems = NAV_ITEMS.filter((i) => !i.agency && isItemVisible(i));
  const agencyItems = NAV_ITEMS.filter((i) => i.agency && isItemVisible(i));

  function labelFor(item: NavItem) {
    return (item.labelKey && labels[item.labelKey]) || item.defaultLabel;
  }

  function renderLink(item: NavItem) {
    const active = isItemActive(item);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setOpen(false)}
        className={`group flex items-center justify-between px-3 py-2 rounded-md text-sm transition-all ${
          active
            ? "bg-pine-wash text-pine-deep font-semibold shadow-2xs border-l-2 border-pine pl-2.5"
            : "text-ink-soft hover:text-ink hover:bg-canvas"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`shrink-0 transition-colors ${active ? "text-pine" : "text-ink-faint group-hover:text-ink-soft"}`}>
            <NavIcon paths={item.icon} />
          </span>
          <span className="truncate">{labelFor(item)}</span>
        </div>
        {item.href === "/safety" && tenant.safetyWarning && (
          <span
            className="w-2 h-2 rounded-full bg-amber shrink-0 animate-pulse ml-1"
            title="WhatsApp disconnected or automatic messages paused"
          />
        )}
      </Link>
    );
  }

  return (
    <>
      {/* Mobile Top Header */}
      <div className="lg:hidden flex items-center justify-between px-4 h-14 border-b border-line bg-panel sticky top-0 z-30 shadow-2xs">
        <span className="font-semibold text-ink truncate text-sm">{tenant.name}</span>
        <div className="flex items-center gap-2">
          <NotificationsBell />
          <button
            onClick={() => setOpen(!open)}
            className="text-xs font-medium text-ink bg-canvas px-2.5 py-1.5 rounded border border-line"
          >
            {open ? "Close" : "Menu ☰"}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-30 lg:hidden animate-in fade-in duration-150"
        />
      )}

      {/* Main Sidebar */}
      <nav
        className={`${
          open ? "fixed inset-y-0 left-0 z-40 w-64 shadow-xl" : "hidden"
        } lg:flex lg:static lg:z-auto lg:w-auto lg:shadow-none flex flex-col h-full lg:h-screen lg:max-h-screen border-r border-line bg-panel select-none overflow-hidden`}
      >
        {/* Tenant Brand Header */}
        <div className="shrink-0 p-4 border-b border-line/60 bg-canvas/30">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1 pr-2">
              <p className="font-semibold text-sm leading-tight text-ink truncate">{tenant.name}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-pine" />
                <p className="text-[11px] font-medium text-ink-soft truncate">{tenant.plan}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="lg:hidden text-ink-faint hover:text-ink p-1 text-xs"
              title="Close navigation"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Menu */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-0.5">
          {mainItems.map(renderLink)}

          {agencyItems.length > 0 && (
            <div className="pt-4 mt-3 border-t border-line/60 space-y-0.5">
              <p className="px-3 pb-1 text-[10px] uppercase tracking-wider text-ink-faint">Agency only</p>
              {agencyItems.map(renderLink)}
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="shrink-0 border-t border-line bg-panel">
          <div className="px-4 py-3 space-y-2.5 bg-canvas/20">
            <Link href="/whatsapp" className="flex items-center gap-2 text-xs hover:text-pine transition-colors">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${connected ? "bg-pine animate-pulse" : "bg-amber"}`}
                aria-hidden
              />
              <span className={connected ? "text-ink font-medium" : "text-amber font-medium"}>
                {connected ? "WhatsApp connected" : "Connect WhatsApp"}
              </span>
            </Link>

            {tenant.replyLimit !== null && (
              <div>
                <div className="flex justify-between text-[11px] text-ink-soft mb-1">
                  <span>AI replies</span>
                  <span className="tabular font-mono">
                    {tenant.repliesUsed}/{tenant.replyLimit}
                  </span>
                </div>
                <div className="h-1 bg-line/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-pine transition-all duration-300"
                    style={{ width: `${Math.min(100, (tenant.repliesUsed / tenant.replyLimit) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {tenant.status === "trial" && trialDays !== null && (
              <p className="text-[11px] text-amber font-medium">
                {trialDays > 0 ? `Trial ends in ${trialDays} days` : "Trial has ended"}
              </p>
            )}
          </div>

          <div className="px-4 py-3 border-t border-line flex items-center justify-between gap-2 bg-panel">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink truncate leading-tight">{session.name}</p>
              <p className="text-[11px] text-ink-faint truncate">{session.email}</p>
            </div>
            <button
              onClick={logout}
              className="text-xs font-medium text-ink-soft hover:text-brick px-2 py-1 rounded hover:bg-canvas transition-colors shrink-0"
              title="Sign out of workspace"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
