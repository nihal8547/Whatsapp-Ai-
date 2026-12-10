"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Field, PageHead, Panel, Tag, Toast, inputClass, useToast } from "@/components/ui";

type Prospect = {
  id: number; phone: string; name: string | null; company: string | null; note: string | null;
  status: string; draft_text: string | null; sent_text: string | null; sent_at: string | null;
  followups_sent: number; last_inbound_at: string | null; error: string | null;
};
type Campaign = { id: number; name: string; pitch: string; goal: string; language: string; status: string };

const FILTERS: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: "review", label: "To review", match: (s) => s === "drafted" },
  { key: "waiting", label: "Waiting for draft", match: (s) => s === "new" },
  { key: "approved", label: "Approved", match: (s) => s === "approved" },
  { key: "contacted", label: "Contacted", match: (s) => s === "sent" },
  { key: "replies", label: "Replies", match: (s) => ["replied", "interested", "meeting"].includes(s) },
  { key: "closed", label: "Won / lost", match: (s) => ["won", "lost"].includes(s) },
  { key: "other", label: "Skipped / stopped", match: (s) => ["skipped", "opted_out", "failed"].includes(s) },
  { key: "all", label: "All", match: () => true },
];

const toneFor = (s: string): "neutral" | "good" | "warn" | "bad" =>
  ["interested", "meeting", "won", "replied"].includes(s) ? "good"
  : ["failed", "opted_out"].includes(s) ? "bad"
  : ["drafted", "approved"].includes(s) ? "warn" : "neutral";

export default function CampaignClient({
  initialCampaign, initialProspects, canEdit,
}: { initialCampaign: Campaign; initialProspects: Prospect[]; canEdit: boolean }) {
  const { message, show } = useToast();
  const [campaign, setCampaign] = useState(initialCampaign);
  const [prospects, setProspects] = useState(initialProspects);
  const [filter, setFilter] = useState("review");
  const [text, setText] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Record<number, string>>({});
  const [pitch, setPitch] = useState(initialCampaign.pitch);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of FILTERS) c[f.key] = prospects.filter((p) => f.match(p.status)).length;
    return c;
  }, [prospects]);
  const shown = prospects.filter((p) => FILTERS.find((f) => f.key === filter)!.match(p.status));

  async function refresh() {
    const res = await fetch(`/api/outreach/campaigns/${campaign.id}`, { cache: "no-store" });
    const data = await res.json();
    if (data.ok) { setProspects(data.prospects); setCampaign(data.campaign); }
  }

  async function addNumbers() {
    setBusy(true);
    const res = await fetch(`/api/outreach/campaigns/${campaign.id}/prospects`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, confirmBusiness: confirm }),
    });
    const d = await res.json();
    setBusy(false);
    if (!d.ok) return show(d.message || d.error || "Could not add numbers");
    show(`Added ${d.added}. Skipped: ${d.existing} already here, ${d.skippedCustomers} existing customers, ${d.skippedOptedOut} opted out, ${d.invalid} invalid, ${d.duplicatesInFile} duplicates.`);
    setText(""); setConfirm(false);
    await refresh();
    setFilter("waiting");
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return show("File is larger than 2 MB.");
    setText(await f.text());
    e.target.value = "";
  }

  async function act(id: number, action: string, extra: Record<string, any> = {}) {
    const res = await fetch(`/api/outreach/prospects/${id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const d = await res.json();
    if (!d.ok) return show(d.error || "Failed");
    setProspects((list) => list.map((p) => (p.id === id ? { ...p, ...d.prospect } : p)));
    setEditing((m) => { const n = { ...m }; delete n[id]; return n; });
  }

  async function approveAll() {
    const res = await fetch(`/api/outreach/campaigns/${campaign.id}/approve-all`, { method: "POST" });
    const d = await res.json();
    if (!d.ok) return show(d.error || "Failed");
    show(`${d.approved} messages approved.`);
    await refresh();
  }

  async function setStatus(status: string) {
    const res = await fetch(`/api/outreach/campaigns/${campaign.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!d.ok) return show(d.error || "Failed");
    setCampaign(d.campaign);
    show(status === "running" ? "Campaign started. Drafts appear within a few minutes." : `Campaign ${status}.`);
  }

  async function savePitch() {
    const res = await fetch(`/api/outreach/campaigns/${campaign.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ pitch }),
    });
    const d = await res.json();
    show(d.ok ? "Offer saved." : d.error || "Failed");
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl space-y-6">
      <Toast message={message} />
      <PageHead
        title={campaign.name}
        lead={`Goal: ${campaign.goal} · ${campaign.language === "ar" ? "Arabic" : "English"}`}
        action={
          canEdit ? (
            campaign.status === "running" ? (
              <Button variant="quiet" onClick={() => setStatus("paused")}>Pause</Button>
            ) : (
              <Button onClick={() => setStatus("running")}>{campaign.status === "paused" ? "Resume" : "Start"} campaign</Button>
            )
          ) : undefined
        }
      />
      <p className="text-xs text-ink-soft -mt-4">
        <Link href="/outreach" className="underline">All campaigns</Link> · Status: <Tag tone={campaign.status === "running" ? "good" : "neutral"}>{campaign.status}</Tag>{" "}
        · Messages go out only when sending is on in your limits and inside your sending hours.
      </p>

      {canEdit && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Panel className="space-y-3">
            <h3 className="font-semibold text-base text-ink">Add numbers</h3>
            <p className="text-xs text-ink-soft">One per line: <code>phone, name, company, note</code> (only the phone is required), or upload a CSV with a phone column. 8-digit Qatar numbers get +974.</p>
            <textarea className={inputClass} rows={6} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={"55123456, Dr Ahmed, Smile Dental, no online booking\n+97466123456, Sara, Glow Salon"} />
            <input type="file" accept=".csv,.txt" onChange={onFile} className="text-xs" />
            <label className="flex items-start gap-2 text-xs text-ink-soft">
              <input type="checkbox" className="mt-0.5" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              These are business contacts I may lawfully message. Existing customers and people who opted out are skipped automatically.
            </label>
            <Button disabled={busy || !text.trim() || !confirm} onClick={addNumbers}>{busy ? "Adding..." : "Add numbers"}</Button>
          </Panel>
          <Panel className="space-y-3">
            <h3 className="font-semibold text-base text-ink">Your offer</h3>
            <Field label="Facts the AI may use" hint="Only true statements: service, price range, benefit, link. The AI will not invent anything else.">
              <textarea className={inputClass} rows={6} value={pitch} onChange={(e) => setPitch(e.target.value)} />
            </Field>
            <Button variant="quiet" onClick={savePitch}>Save offer</Button>
          </Panel>
        </div>
      )}

      <Panel className="space-y-4" pad>
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={`px-2.5 py-1 rounded-md text-xs border ${filter === f.key ? "bg-pine-wash border-pine text-pine-deep font-semibold" : "border-line text-ink-soft"}`}>
                {f.label} ({counts[f.key]})
              </button>
            ))}
          </div>
          {canEdit && filter === "review" && counts.review > 0 && <Button onClick={approveAll}>Approve all {counts.review}</Button>}
        </div>

        {shown.length === 0 ? (
          <p className="text-sm text-ink-soft py-6 text-center">Nothing here.</p>
        ) : (
          <div className="divide-y divide-line/70">
            {shown.map((p) => {
              const isEditing = editing[p.id] !== undefined;
              const canChange = canEdit && ["new", "drafted", "approved"].includes(p.status);
              return (
                <div key={p.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 text-sm">
                      <span className="font-medium text-ink">{p.name || p.phone}</span>
                      {p.company && <span className="text-ink-soft"> · {p.company}</span>}
                      <span className="text-ink-faint text-xs font-mono"> {p.name ? `+${p.phone}` : ""}</span>
                      {p.note && <p className="text-xs text-ink-soft">{p.note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {p.followups_sent > 0 && <span className="text-xs text-ink-soft">{p.followups_sent} follow-up</span>}
                      <Tag tone={toneFor(p.status)}>{p.status.replace("_", " ")}</Tag>
                    </div>
                  </div>

                  {(p.draft_text || p.sent_text) && !isEditing && (
                    <p className="text-sm text-ink bg-canvas/60 border border-line/60 rounded-md px-3 py-2 whitespace-pre-wrap">{p.sent_text || p.draft_text}</p>
                  )}
                  {isEditing && (
                    <textarea className={inputClass} rows={4} value={editing[p.id]} onChange={(e) => setEditing({ ...editing, [p.id]: e.target.value })} />
                  )}
                  {p.error && <p className="text-xs text-brick">{p.error}</p>}

                  <div className="flex flex-wrap gap-2">
                    {canChange && !isEditing && p.draft_text && <Button variant="quiet" onClick={() => setEditing({ ...editing, [p.id]: p.draft_text ?? "" })}>Edit</Button>}
                    {canChange && isEditing && <Button onClick={() => act(p.id, "save", { draft_text: editing[p.id] })}>Save</Button>}
                    {canChange && p.status === "drafted" && !isEditing && <Button onClick={() => act(p.id, "approve")}>Approve</Button>}
                    {canChange && p.status === "approved" && <Button variant="quiet" onClick={() => act(p.id, "unapprove")}>Pull back</Button>}
                    {canEdit && ["new", "drafted", "approved", "failed"].includes(p.status) && <Button variant="quiet" onClick={() => act(p.id, "skip")}>Skip</Button>}
                    {canEdit && p.status === "skipped" && <Button variant="quiet" onClick={() => act(p.id, "unskip")}>Undo skip</Button>}
                    {canEdit && ["replied", "interested", "meeting"].includes(p.status) && (
                      <>
                        <Button variant="quiet" onClick={() => act(p.id, "stage", { stage: "interested" })}>Interested</Button>
                        <Button variant="quiet" onClick={() => act(p.id, "stage", { stage: "meeting" })}>Meeting set</Button>
                        <Button variant="quiet" onClick={() => act(p.id, "stage", { stage: "won" })}>Won</Button>
                        <Button variant="danger" onClick={() => act(p.id, "stage", { stage: "lost" })}>Lost</Button>
                      </>
                    )}
                    {["sent", "replied", "interested", "meeting", "won", "lost"].includes(p.status) && (
                      <Link href={`/chats?phone=${p.phone}`} className="text-xs underline self-center text-ink-soft">Open chat</Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
