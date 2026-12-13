"use client";

import { useState } from "react";
import { Button, Field, inputClass, Panel, Tag, Toast, useToast } from "@/components/ui";

type Meta = { connected: boolean; tail: string; status: string; checked_at: string | null };

export default function MetaPanel({ initial }: { initial: Meta }) {
  const { message, show } = useToast();
  const [meta, setMeta] = useState<Meta>(initial);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(method: "PUT" | "POST", body?: object) {
    setBusy(true);
    const res = await fetch("/api/admin/meta", {
      method,
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!d.ok) {
      show(d.error === "invalid_token_format" ? "That does not look like a Meta access token." : "Could not complete the request.");
      return;
    }
    setMeta({ connected: d.connected, tail: d.tail, status: d.status, checked_at: d.checked_at });
    setToken("");
    show(d.valid === false ? "Saved, but Meta rejected the token." : method === "PUT" ? (d.connected ? "Meta connected." : "Meta disconnected.") : "Token is valid.");
  }

  const ok = meta.status.startsWith("ok");

  return (
    <div className="px-6 lg:px-8 pb-10 max-w-7xl mx-auto">
      <Toast message={message} />
      <Panel className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="font-semibold text-base text-ink">Meta Ads connection</h3>
            <p className="text-xs text-ink-soft mt-1 max-w-2xl">
              When a customer taps a Facebook or Instagram Click-to-WhatsApp ad, the bot already sees the ad id.
              With this token it also looks up the ad name, campaign and ad text from Meta, so the AI knows exactly
              which ad the customer came from and the Ads page shows real ad names.
            </p>
          </div>
          <Tag tone={meta.connected ? (ok ? "good" : "warn") : "neutral"}>
            {meta.connected ? (ok ? "Connected" : "Needs attention") : "Not connected"}
          </Tag>
        </div>

        {meta.connected && (
          <p className="text-xs text-ink-soft">
            Token {meta.tail} · {meta.status || "not tested"}
            {meta.checked_at ? ` · checked ${new Date(meta.checked_at).toLocaleString()}` : ""}
          </p>
        )}

        <Field
          label={meta.connected ? "Replace access token" : "Access token"}
          hint="Business Manager → System Users → Generate token (permission: ads_read). The ad accounts of your clients must be shared with your Business Manager."
        >
          <input
            className={inputClass}
            type="password"
            autoComplete="off"
            placeholder="EAAB…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </Field>

        <div className="flex gap-2 flex-wrap">
          <Button disabled={busy || !token.trim()} onClick={() => call("PUT", { token })}>
            {busy ? "Checking..." : "Save and test"}
          </Button>
          {meta.connected && (
            <>
              <Button variant="quiet" disabled={busy} onClick={() => call("POST")}>
                Test again
              </Button>
              <Button
                variant="quiet"
                disabled={busy}
                onClick={() => confirm("Disconnect Meta? Ads will still be recognised, but names will not be looked up.") && call("PUT", { token: "" })}
              >
                Disconnect
              </Button>
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
