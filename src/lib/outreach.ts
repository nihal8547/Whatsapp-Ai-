import { one } from "@/lib/db";
import { normalizePhoneNumber } from "@/lib/contacts-import";

export type OutreachSettings = {
  enabled: boolean; // master switch: nothing is sent while false
  daily_cap: number;
  hourly_cap: number;
  window_start: string; // HH:MM, Asia/Qatar
  window_end: string;
  days: number[]; // 0 = Sunday ... 6 = Saturday
  approval: "all" | "first_batch"; // first_batch = first 10 sends need approval, rest auto-approved
  followup_days: number[]; // e.g. [3, 7]
  sender_intro: string; // identifies the sender in the first message
  optout_line: string;
};

export const DEFAULT_OUTREACH_SETTINGS: OutreachSettings = {
  enabled: false,
  daily_cap: 15,
  hourly_cap: 4,
  window_start: "09:00",
  window_end: "18:00",
  days: [0, 1, 2, 3, 4],
  approval: "all",
  followup_days: [3, 7],
  sender_intro: "",
  optout_line: "Reply STOP if you'd rather not hear from us.",
};

/** Hard ceilings that no tenant setting can exceed (protects the WhatsApp number). */
export const OUTREACH_HARD_MAX_DAILY = 40;
export const OUTREACH_HARD_MAX_HOURLY = 10;

export async function getOutreachSettings(tenantId: number): Promise<OutreachSettings> {
  const row = await one<{ outreach_settings: any }>(
    `SELECT outreach_settings FROM wa_bot_settings WHERE tenant_id = $1`,
    [tenantId]
  );
  return { ...DEFAULT_OUTREACH_SETTINGS, ...(row?.outreach_settings ?? {}) };
}

export function cleanOutreachSettings(input: any, current: OutreachSettings): OutreachSettings {
  const hhmm = (v: any, d: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : d);
  const int = (v: any, d: number, min: number, max: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
  };
  const days = Array.isArray(input?.days)
    ? Array.from(new Set(input.days.map((d: any) => int(d, -1, -1, 6)).filter((d: number) => d >= 0)))
    : current.days;
  const followups = Array.isArray(input?.followup_days)
    ? input.followup_days.map((d: any) => int(d, 0, 0, 30)).filter((d: number) => d > 0).slice(0, 3)
    : current.followup_days;
  return {
    enabled: input?.enabled === undefined ? current.enabled : Boolean(input.enabled),
    daily_cap: int(input?.daily_cap, current.daily_cap, 1, OUTREACH_HARD_MAX_DAILY),
    hourly_cap: int(input?.hourly_cap, current.hourly_cap, 1, OUTREACH_HARD_MAX_HOURLY),
    window_start: hhmm(input?.window_start, current.window_start),
    window_end: hhmm(input?.window_end, current.window_end),
    days: (days as number[]).length ? (days as number[]) : current.days,
    approval: input?.approval === "first_batch" ? "first_batch" : input?.approval === "all" ? "all" : current.approval,
    followup_days: followups,
    sender_intro: String(input?.sender_intro ?? current.sender_intro).slice(0, 200),
    optout_line: String(input?.optout_line ?? current.optout_line).trim().slice(0, 160) || DEFAULT_OUTREACH_SETTINGS.optout_line,
  };
}

export type ParsedProspect = {
  phone: string;
  name: string;
  company: string;
  note: string;
};

/**
 * Accepts pasted lines or a CSV: "phone, name, company, note" per line.
 * If the first line is a header (phone/number/mobile/whatsapp), columns are matched by name.
 */
export function parseProspects(text: string, countryPrefix = "974") {
  const out: ParsedProspect[] = [];
  const invalid: { raw: string; reason: string }[] = [];
  const seen = new Set<string>();
  let duplicates = 0;

  const lines = String(text ?? "")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 2000) return { rows: out, invalid, duplicates, error: "Max 2,000 numbers per upload" };

  const split = (l: string) => l.split(/[,\t;|]/).map((c) => c.trim().replace(/^"|"$/g, ""));
  let idx = { phone: 0, name: 1, company: 2, note: 3 };
  let start = 0;
  const head = split(lines[0] ?? "").map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const p = head.findIndex((h) => ["phone", "number", "mobile", "whatsapp", "phonenumber"].includes(h));
  if (p !== -1) {
    const find = (names: string[], d: number) => {
      const i = head.findIndex((h) => names.includes(h));
      return i === -1 ? d : i;
    };
    idx = {
      phone: p,
      name: find(["name", "contact", "contactname", "fullname"], -1),
      company: find(["company", "business", "businessname", "organization"], -1),
      note: find(["note", "notes", "interest", "context"], -1),
    };
    start = 1;
  }

  for (let i = start; i < lines.length; i++) {
    const cells = split(lines[i]);
    const raw = cells[idx.phone] ?? "";
    const n = normalizePhoneNumber(raw, countryPrefix);
    if (!n.valid) {
      invalid.push({ raw: lines[i].slice(0, 60), reason: n.reason ?? "Invalid number" });
      continue;
    }
    if (seen.has(n.phone)) {
      duplicates++;
      continue;
    }
    seen.add(n.phone);
    out.push({
      phone: n.phone,
      name: (idx.name >= 0 ? cells[idx.name] : "")?.slice(0, 80) ?? "",
      company: (idx.company >= 0 ? cells[idx.company] : "")?.slice(0, 120) ?? "",
      note: (idx.note >= 0 ? cells[idx.note] : "")?.slice(0, 300) ?? "",
    });
  }
  return { rows: out, invalid, duplicates, error: undefined as string | undefined };
}

export const PROSPECT_STAGES = [
  "new", "drafted", "approved", "sent", "replied", "interested", "meeting", "won", "lost",
  "opted_out", "skipped", "failed",
] as const;
export type ProspectStage = (typeof PROSPECT_STAGES)[number];

import { requireTenant, requireOwner, AuthError } from "@/lib/auth";

async function assertModule(tenantId: number) {
  const row = await one<{ modules: any }>(`SELECT modules FROM wa_tenants WHERE id = $1`, [tenantId]);
  const mods = Array.isArray(row?.modules) ? row!.modules : [];
  if (!mods.includes("outreach")) throw new AuthError("outreach_module_not_enabled", 403);
}

/** Tenant context for reading outreach data. Fails if the module is not enabled for the tenant. */
export async function requireOutreach(req?: Request) {
  const ctx = await requireTenant(req);
  await assertModule(ctx.tenantId);
  return ctx;
}

/** Same, but owner/admin only (changes campaigns, approvals, settings). */
export async function requireOutreachOwner(req?: Request) {
  const ctx = await requireOwner(req);
  await assertModule(ctx.tenantId);
  return ctx;
}
