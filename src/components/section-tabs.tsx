"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Tab bar shown on top of pages that belong to one menu section, so the sidebar can stay short.
 * Pages keep their own URLs; this only links them together.
 */
type Tab = {
  href: string;
  label: string;
  labelKey?: string;
  module?: string;
  ownerOnly?: boolean;
  notStaff?: boolean;
};

const GROUPS: Tab[][] = [
  // Bookings
  [
    { href: "/appointments", label: "Bookings", labelKey: "appointments", module: "appointments" },
    { href: "/services", label: "Services & hours", labelKey: "services", module: "appointments" },
  ],
  // Customers
  [
    { href: "/contacts", label: "Contacts" },
    { href: "/followups", label: "Follow-ups" },
    { href: "/broadcasts", label: "Send to customers", notStaff: true },
    { href: "/analytics", label: "Reports" },
  ],
  // AI Training
  [
    { href: "/assistant", label: "Business info" },
    { href: "/faqs", label: "FAQs", module: "faq" },
    { href: "/media", label: "Photos & files", module: "media" },
    { href: "/data", label: "Upload data", ownerOnly: true },
  ],
  // Settings
  [
    { href: "/settings", label: "General" },
    { href: "/whatsapp", label: "WhatsApp number" },
    { href: "/team", label: "Team" },
    { href: "/integrations", label: "Advanced (API)", ownerOnly: true },
  ],
];

function inGroup(path: string, group: Tab[]) {
  return group.some((t) => path === t.href || path.startsWith(t.href + "/"));
}

export default function SectionTabs({
  role,
  superAdmin,
  modules,
  labels,
}: {
  role: string;
  superAdmin: boolean;
  modules: string[];
  labels: Record<string, string>;
}) {
  const path = usePathname();
  const group = GROUPS.find((g) => inGroup(path, g));
  if (!group) return null;

  const isOwner = role === "owner" || superAdmin;
  const tabs = group.filter((t) => {
    if (t.module && !modules.includes(t.module)) return false;
    if (t.ownerOnly && !isOwner) return false;
    if (t.notStaff && role === "staff" && !superAdmin) return false;
    return true;
  });
  if (tabs.length < 2) return null;

  return (
    <div className="shrink-0 border-b border-line bg-panel px-4 lg:px-6 overflow-x-auto">
      <div className="flex gap-1 min-w-max">
        {tabs.map((t) => {
          const active = path === t.href || path.startsWith(t.href + "/");
          const text =
            t.href === "/services"
              ? `${labels["services"] || labels["service"] || "Services"} & hours`
              : (t.labelKey && labels[t.labelKey]) || t.label;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`px-3 py-2.5 text-sm border-b-2 -mb-px transition-colors ${
                active
                  ? "border-pine text-pine-deep font-semibold"
                  : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {text}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
