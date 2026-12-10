"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Field, PageHead, Panel, Tag, Toast, inputClass, useToast } from "@/components/ui";
import type { OutreachSettings } from "@/lib/outreach";

type Campaign = {
  id: number; name: string; goal: string; status: string;
  total: number; drafted: number; approved: number; contacted: number; replied: number; won: number;
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function OutreachClient({
  initialCampaigns,
  initialSettings,
  canEdit,
}: {
  initialCampaigns: Campaign[];
  initialSettings: OutreachSettings;
  canEdit: boolean;
}) {
  const { message, show } = useToast();
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [settings, setSettings] = useState(initialSettings);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [goal, setGoal] = useState("call");
  const [language, setLanguage] = useState("en");
  const [busy, setBusy] = useState(false);

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const res = await fetch("/api/outreach/campaigns", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, pitch, goal, language }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) return show(data.error || "Could not create campaign");
    window.location.href = `/outreach/${data.campaign.id}`;
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/outreach/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) return show(data.error || "Could not save settings");
    setSettings(data.settings);
    show("Outreach settings saved.");
  }

  const toggleDay = (d: number) =>
    setSettings((s) => ({ ...s, days: s.days.includes(d) ? s.days.filter((x) => x !== d) : [...s.days, d].sort() }));

  return (
    <div className="p-6 lg:p-8 max-w-5xl space-y-8">
      <Toast message={message} />
      <PageHead
        title="Outreach"
        lead="Message businesses you choose, with a short personal first message you approve. Replies are handled by your AI assistant, and anyone who says STOP is never contacted again."
      />

      {/* Campaigns */}
      <Panel className="space-y-4">
        <h3 className="font-semibold text-base text-ink">Campaigns</h3>
        {campaigns.length === 0 ? (
          <p className="text-sm text-ink-soft">No campaigns yet. Create your first one below.</p>
        ) : (
          <div className="divide-y divide-line/70">
            {campaigns.map((c) => (
              <Link key={c.id} href={`/outreach/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-canvas/50 -mx-2 px-2 rounded-md">
                <div className="min-w-0">
                  <p className="font-medium text-sm text-ink truncate">{c.name}</p>
                  <p className="text-xs text-ink-soft mt-0.5">
                    {c.total} numbers · {c.drafted} to review · {c.approved} approved · {c.contacted} contacted · {c.replied} replied · {c.won} won
                  </p>
                </div>
                <Tag tone={c.status === "running" ? "good" : c.status === "paused" ? "warn" : "neutral"}>{c.status}</Tag>
              </Link>
            ))}
          </div>
        )}
      </Panel>

      {canEdit && (
        <Panel className="space-y-4">
          <h3 className="font-semibold text-base text-ink">New campaign</h3>
          <form onSubmit={createCampaign} className="space-y-4">
            <Field label="Campaign name">
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dental clinics Doha" required />
            </Field>
            <Field label="What are you offering?" hint="Key facts the AI may use: service, price range, why it helps, booking link. Do not include anything untrue.">
              <textarea className={inputClass} rows={4} value={pitch} onChange={(e) => setPitch(e.target.value)} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Goal of the conversation">
                <select className={inputClass} value={goal} onChange={(e) => setGoal(e.target.value)}>
                  <option value="call">Book a call</option>
                  <option value="quote">Send a quote</option>
                  <option value="booking">Get a booking</option>
                  <option value="visit">Get a visit</option>
                  <option value="reply">Just start a conversation</option>
                </select>
              </Field>
              <Field label="Language">
                <select className={inputClass} value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="en">English</option>
                  <option value="ar">Arabic</option>
                </select>
              </Field>
            </div>
            <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create campaign"}</Button>
          </form>
        </Panel>
      )}

      {/* Sending limits */}
      <Panel className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="font-semibold text-base text-ink">Sending limits</h3>
          <Tag tone={settings.enabled ? "good" : "neutral"}>{settings.enabled ? "Sending on" : "Sending off"}</Tag>
        </div>
        <p className="text-xs text-ink-soft">
          Cold messages are the most likely thing to get a WhatsApp number restricted, so these limits are deliberately low. Nothing is sent while sending is off.
        </p>
        <form onSubmit={saveSettings} className="space-y-4">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={settings.enabled} disabled={!canEdit}
              onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />
            Allow outreach messages to be sent
          </label>
          <div className="grid sm:grid-cols-4 gap-4">
            <Field label="Per day (max 40)">
              <input type="number" min={1} max={40} className={inputClass} value={settings.daily_cap} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, daily_cap: Number(e.target.value) })} />
            </Field>
            <Field label="Per hour (max 10)">
              <input type="number" min={1} max={10} className={inputClass} value={settings.hourly_cap} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, hourly_cap: Number(e.target.value) })} />
            </Field>
            <Field label="From (Qatar time)">
              <input type="time" className={inputClass} value={settings.window_start} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, window_start: e.target.value })} />
            </Field>
            <Field label="Until">
              <input type="time" className={inputClass} value={settings.window_end} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, window_end: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {DAY_NAMES.map((d, i) => (
              <button type="button" key={d} disabled={!canEdit} onClick={() => toggleDay(i)}
                className={`px-2.5 py-1 rounded-md text-xs border ${settings.days.includes(i) ? "bg-pine-wash border-pine text-pine-deep font-semibold" : "border-line text-ink-soft"}`}>
                {d}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Who is sending? (added to the first message)" hint='e.g. "Hi, this is Nihal from Webbea"'>
              <input className={inputClass} value={settings.sender_intro} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, sender_intro: e.target.value })} />
            </Field>
            <Field label="Opt-out line (always added)">
              <input className={inputClass} value={settings.optout_line} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, optout_line: e.target.value })} />
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Approval">
              <select className={inputClass} value={settings.approval} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, approval: e.target.value as any })}>
                <option value="all">I approve every message</option>
                <option value="first_batch">I approve the first 10, then automatic</option>
              </select>
            </Field>
            <Field label="Follow-up after (days)" hint="Comma separated, max 3. A follow-up is never sent after a reply or STOP.">
              <input className={inputClass} value={settings.followup_days.join(", ")} disabled={!canEdit}
                onChange={(e) => setSettings({ ...settings, followup_days: e.target.value.split(",").map((x) => Number(x.trim())).filter((n) => n > 0) })} />
            </Field>
          </div>
          {canEdit && <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save limits"}</Button>}
        </form>
      </Panel>
    </div>
  );
}
